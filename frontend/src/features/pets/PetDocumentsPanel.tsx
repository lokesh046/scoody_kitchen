import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Image as ImageIcon, Loader2, Paperclip, Trash2, UploadCloud } from 'lucide-react';
import { fetchPetDocuments, uploadPetDocument, deletePetDocument, type PetDocumentResponse } from '../../api/pets';

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const ACCEPTED_TYPES = 'application/pdf,image/png,image/jpeg';

/**
 * Lab reports, prescriptions, or any other record a pet owner wants on file --
 * kept separate from (and placed before) the vet-authored Medical Logs tab,
 * same split as the mobile app's PetDocumentsModal.
 */
export function PetDocumentsPanel({ petId, petName }: { petId: number; petName: string }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const { data: documents, isLoading, isError } = useQuery({
    queryKey: ['pet-documents', petId],
    queryFn: () => fetchPetDocuments(petId),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadPetDocument(petId, file),
    onSuccess: () => {
      setError('');
      qc.invalidateQueries({ queryKey: ['pet-documents', petId] });
    },
    onError: (e: any) => setError(e?.response?.data?.detail || 'Could not upload this document. Please try again.'),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('File size exceeds the 10MB limit.');
      return;
    }
    uploadMutation.mutate(file);
  };

  const handleDelete = async (doc: PetDocumentResponse) => {
    if (!window.confirm(`Remove "${doc.original_filename}"? This cannot be undone.`)) return;
    setDeletingId(doc.id);
    try {
      await deletePetDocument(petId, doc.id);
      qc.invalidateQueries({ queryKey: ['pet-documents', petId] });
    } catch {
      setError('Could not delete this document. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border border-cardboard/70 rounded-2xl bg-white p-4 sm:p-5 space-y-3">
        <h4 className="font-display text-base text-ink font-bold">Lab Reports &amp; Other Records</h4>
        <p className="font-body text-sm leading-relaxed text-ink/75">
          Upload a lab report, prescription, or any other record for {petName}. Any vet who has consulted with{' '}
          {petName} can view these too. PDF, PNG, or JPEG, up to 10MB.
        </p>
        <input ref={fileRef} type="file" accept={ACCEPTED_TYPES} className="hidden" onChange={handleFileChange} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploadMutation.isPending}
          className="min-h-11 px-4 font-body text-sm font-semibold rounded-[12px] cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paprika bg-paprika text-white hover:bg-paprika/90 disabled:opacity-60 flex items-center justify-center gap-2 w-full sm:w-auto"
        >
          {uploadMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
          {uploadMutation.isPending ? 'Uploading...' : 'Upload Document'}
        </button>
        {error && <div className="text-paprika text-xs" role="alert">{error}</div>}
      </div>

      {isLoading ? (
        <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-paprika" /></div>
      ) : isError ? (
        <div className="py-6 text-sm text-paprika">Couldn't load documents. Please try again.</div>
      ) : !documents || documents.length === 0 ? (
        <div className="border border-dashed border-cardboard rounded-2xl p-8 flex flex-col items-center gap-2 bg-paperLight">
          <Paperclip className="w-6 h-6 text-turmeric" />
          <p className="font-body text-sm text-ink/75">No documents yet.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li key={doc.id} className="border border-cardboard/60 rounded-2xl bg-white flex items-center gap-3 p-3">
              <a
                href={doc.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-0 flex items-center gap-3"
              >
                {doc.file_type === 'pdf' ? (
                  <FileText className="w-4 h-4 text-paprika shrink-0" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-paprika shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-body text-sm font-semibold text-ink truncate">{doc.original_filename}</div>
                  <div className="font-mono text-[10px] text-ink/60 mt-0.5">{fmt(doc.created_at)}</div>
                </div>
              </a>
              <button
                type="button"
                disabled={deletingId === doc.id}
                onClick={() => handleDelete(doc)}
                aria-label={`Delete ${doc.original_filename}`}
                className="w-11 h-11 shrink-0 border border-navy/15 rounded-[12px] flex items-center justify-center cursor-pointer hover:bg-navy/10 text-paprika disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paprika"
              >
                {deletingId === doc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
