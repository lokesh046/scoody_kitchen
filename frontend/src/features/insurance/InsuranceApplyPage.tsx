import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth';
import { Header } from '../../components/Header';
import { uploadInsuranceDocument, submitInsuranceApplication, type InsurancePetInput } from '../../api/insurance_applications';
import {
  Lock, CheckCircle2, Loader2, AlertCircle, ArrowLeft, PawPrint, Plus, Trash2, ShieldCheck,
} from 'lucide-react';

type PetFormState = InsurancePetInput;

const emptyPet = (): PetFormState => ({
  name: '',
  pet_type: 'Dog',
  breed_details: '',
  breed_category: 'Medium',
  dob: '',
  age: '',
  gender: 'Male',
  body_colour: '',
  pet_value: 0,
  has_rfid: false,
  rfid_number: '',
  commercial_use: false,
  unique_identification_mark: '',
  front_image_with_owner_url: '',
  back_image_url: '',
  left_image_url: '',
  right_image_url: '',
});

type ImageSlot = 'front_image_with_owner_url' | 'back_image_url' | 'left_image_url' | 'right_image_url';

const imageSlots: { key: ImageSlot; label: string; hint: string }[] = [
  { key: 'front_image_with_owner_url', label: 'Front (with Owner)', hint: 'Pet facing camera, owner included.' },
  { key: 'back_image_url', label: 'Back View', hint: 'Full back of the pet.' },
  { key: 'left_image_url', label: 'Left Side', hint: 'Full left profile.' },
  { key: 'right_image_url', label: 'Right Side', hint: 'Full right profile.' },
];

export default function InsuranceApplyPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [email, setEmail] = useState(user?.email || '');
  const [pets, setPets] = useState<PetFormState[]>([emptyPet()]);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const updatePet = (index: number, field: keyof PetFormState, value: string | number | boolean) => {
    setPets((prev) => prev.map((pet, i) => (i === index ? { ...pet, [field]: value } : pet)));
  };

  const addPet = () => {
    if (pets.length < 10) setPets((prev) => [...prev, emptyPet()]);
  };

  const removePet = (index: number) => {
    if (pets.length > 1) setPets((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImageUpload = async (petIndex: number, slot: ImageSlot, file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Each photo must be under 5MB.');
      return;
    }
    const slotKey = `${petIndex}-${slot}`;
    setUploadingSlot(slotKey);
    setErrorMsg('');
    try {
      const url = await uploadInsuranceDocument(file);
      updatePet(petIndex, slot, url);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to upload photo.');
    } finally {
      setUploadingSlot((current) => (current === slotKey ? null : current));
    }
  };

  const validate = (): boolean => {
    if (!email.trim()) {
      setErrorMsg('Email is required.');
      return false;
    }
    for (let i = 0; i < pets.length; i++) {
      const pet = pets[i];
      if (!pet.name.trim() || !pet.breed_details.trim() || !pet.dob.trim() || !pet.age.trim() || !pet.body_colour.trim()) {
        setErrorMsg(`Please fill in every required field for Pet ${i + 1}.`);
        return false;
      }
      if (pet.has_rfid && !pet.rfid_number?.trim()) {
        setErrorMsg(`Pet ${i + 1}: RFID / Microchip number is required when RFID is set to Yes.`);
        return false;
      }
      if (!pet.front_image_with_owner_url || !pet.back_image_url || !pet.left_image_url || !pet.right_image_url) {
        setErrorMsg(`Pet ${i + 1}: all four photos (front with owner, back, left, right) are required.`);
        return false;
      }
    }
    setErrorMsg('');
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const result = await submitInsuranceApplication({ email, pets });
      setSubmittedId(result.id);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to submit application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-paper flex flex-col justify-between">
        <Header />
        <main className="flex-grow max-w-7xl w-full mx-auto px-4 md:px-8 py-16 flex items-center justify-center">
          <div className="max-w-md w-full border border-cardboard bg-paperLight p-12 rounded-sm text-center shadow-xs">
            <Lock className="w-12 h-12 text-cardboard mx-auto mb-4 stroke-1" />
            <h4 className="font-display font-black text-lg text-ink mb-2">AUTHENTICATION REQUIRED</h4>
            <p className="font-body text-xs text-ink opacity-70 mb-6">
              Please log in or register first before applying for pet insurance.
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="bg-paprika text-paper font-body font-bold text-xs uppercase px-5 py-2.5 rounded-sm tracking-wide hover:opacity-90 cursor-pointer shadow-xs"
            >
              Sign In / Register
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (submittedId !== null) {
    return (
      <div className="min-h-screen bg-paper flex flex-col justify-between">
        <Header />
        <main className="flex-grow max-w-3xl w-full mx-auto px-4 md:px-8 py-16 flex items-center justify-center">
          <div className="border border-cardboard bg-paperLight p-12 rounded-sm shadow-md text-center max-w-lg mx-auto space-y-6 relative overflow-hidden">
            <div className="absolute left-1.5 top-0 bottom-0 border-l border-dashed border-cardboard opacity-40"></div>
            <CheckCircle2 className="w-14 h-14 text-herb mx-auto stroke-1" />
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-paprika font-bold px-2.5 py-1 bg-paper border border-cardboard rounded-sm">
                APPLICATION RECEIVED
              </span>
              <h2 className="font-display font-black text-2xl text-ink pt-2">Insurance Application Submitted</h2>
            </div>
            <p className="font-body text-xs text-ink opacity-80 leading-relaxed max-w-sm mx-auto">
              Your pet details and photos have been received. Our team will review and reach out to you at {email}.
            </p>
            <div className="bg-paper p-4 border border-cardboard border-dashed rounded-sm font-mono text-[10px] text-ink opacity-70">
              Application Reference: #{submittedId}
            </div>
            <button
              onClick={() => navigate('/profile')}
              className="bg-paprika text-paper font-body font-bold text-xs uppercase px-5 py-3 rounded-sm tracking-wide hover:opacity-90 cursor-pointer shadow-xs inline-flex items-center space-x-2"
            >
              <span>Back to Profile</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between caret-turmeric">
      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-in {
          animation: slideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
      <Header />
      <main className="flex-grow max-w-4xl w-full mx-auto px-4 md:px-8 py-8">
        <div className="mb-6 text-left">
          <button
            onClick={() => navigate('/profile')}
            className="font-mono text-[9px] uppercase tracking-wider text-ink opacity-70 hover:opacity-100 flex items-center space-x-1 border-0 bg-transparent cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Profile</span>
          </button>
        </div>

        <div className="bg-paperLight border border-cardboard p-8 rounded-sm shadow-sm space-y-8 relative overflow-hidden text-left animate-slide-in">
          <div className="absolute left-1.5 top-0 bottom-0 border-l border-dashed border-cardboard opacity-40"></div>

          <div className="space-y-1 pl-4">
            <h2 className="font-display font-black text-3xl uppercase tracking-tight text-turmeric flex items-center space-x-2">
              <ShieldCheck className="w-7 h-7 text-paprika" />
              <span>Pet Insurance Application</span>
            </h2>
            <p className="font-body text-xs text-ink opacity-70">
              Tell us about each pet you'd like covered. You can apply for multiple pets in one application.
            </p>
          </div>

          <hr className="border-t border-dashed border-cardboard pl-4" />

          {errorMsg && (
            <div className="p-3 bg-navy/10 border border-turmeric border-opacity-30 rounded-sm text-xs font-body text-paprika ml-4 flex items-start space-x-2 animate-slide-in">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8 pl-4 font-body">
            <div className="space-y-1 max-w-sm">
              <label htmlFor="applicant-email" className="font-mono text-[10px] uppercase text-paprika font-bold block">
                Email ID:
              </label>
              <input
                type="email"
                id="applicant-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paper font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                required
              />
            </div>

            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase text-paprika font-bold block">No of Pets:</span>
              <span className="font-display font-black text-xl text-ink">{pets.length}</span>
            </div>

            {pets.map((pet, index) => (
              <div key={index} className="border border-cardboard bg-paper p-5 rounded-sm space-y-5 relative animate-slide-in">
                <div className="flex justify-between items-center border-b border-cardboard border-opacity-25 pb-3">
                  <h3 className="font-display font-bold text-lg text-ink flex items-center space-x-1.5">
                    <PawPrint className="w-4 h-4 text-turmeric" />
                    <span>Pet {index + 1}</span>
                  </h3>
                  {pets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePet(index)}
                      className="text-paprika hover:opacity-70 flex items-center space-x-1 font-mono text-[9px] uppercase font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Name of the Pet:</label>
                    <input
                      type="text"
                      value={pet.name}
                      onChange={(e) => updatePet(index, 'name', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Type of Pet:</label>
                    <select
                      value={pet.pet_type}
                      onChange={(e) => updatePet(index, 'pet_type', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric cursor-pointer"
                    >
                      <option value="Dog">Dog</option>
                      <option value="Cat">Cat</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Breed Category:</label>
                    <select
                      value={pet.breed_category}
                      onChange={(e) => updatePet(index, 'breed_category', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric cursor-pointer"
                    >
                      <option value="Small">Small</option>
                      <option value="Medium">Medium</option>
                      <option value="Large">Large</option>
                    </select>
                  </div>
                  <div className="space-y-1 md:col-span-3">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Breed Details:</label>
                    <input
                      type="text"
                      value={pet.breed_details}
                      onChange={(e) => updatePet(index, 'breed_details', e.target.value)}
                      placeholder="e.g. Labrador Retriever"
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Pet DOB:</label>
                    <input
                      type="date"
                      value={pet.dob}
                      onChange={(e) => updatePet(index, 'dob', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Pet Age:</label>
                    <input
                      type="text"
                      value={pet.age}
                      onChange={(e) => updatePet(index, 'age', e.target.value)}
                      placeholder="e.g. 2 years"
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Pet Gender:</label>
                    <select
                      value={pet.gender}
                      onChange={(e) => updatePet(index, 'gender', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Pet Body Colour:</label>
                    <input
                      type="text"
                      value={pet.body_colour}
                      onChange={(e) => updatePet(index, 'body_colour', e.target.value)}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Pet Value:</label>
                    <input
                      type="number"
                      min="0"
                      value={pet.pet_value}
                      onChange={(e) => updatePet(index, 'pet_value', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">RFID:</label>
                    <select
                      value={pet.has_rfid ? 'yes' : 'no'}
                      onChange={(e) => updatePet(index, 'has_rfid', e.target.value === 'yes')}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric cursor-pointer"
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                  {pet.has_rfid && (
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase text-paprika font-bold block">RFID / Microchip No:</label>
                      <input
                        type="text"
                        value={pet.rfid_number || ''}
                        onChange={(e) => updatePet(index, 'rfid_number', e.target.value)}
                        className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                        required
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Commercial Use:</label>
                    <select
                      value={pet.commercial_use ? 'yes' : 'no'}
                      onChange={(e) => updatePet(index, 'commercial_use', e.target.value === 'yes')}
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric cursor-pointer"
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                  <div className="space-y-1 md:col-span-3">
                    <label className="font-mono text-[10px] uppercase text-paprika font-bold block">Unique Identification Mark:</label>
                    <input
                      type="text"
                      value={pet.unique_identification_mark || ''}
                      onChange={(e) => updatePet(index, 'unique_identification_mark', e.target.value)}
                      placeholder="e.g. white patch on left ear"
                      className="w-full px-3 py-2 border border-cardboard rounded-sm bg-paperLight font-body text-sm text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-dashed border-cardboard border-opacity-40">
                  <p className="font-body text-xs text-ink opacity-70">
                    Pet Photos (PNG, JPG, max 5MB each):
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {imageSlots.map((slot) => {
                      const slotKey = `${index}-${slot.key}`;
                      const isUploading = uploadingSlot === slotKey;
                      const uploadedUrl = pet[slot.key];
                      return (
                        <div key={slot.key} className="border border-cardboard bg-paperLight p-3 rounded-sm flex flex-col justify-between space-y-2">
                          <div className="space-y-0.5 text-center">
                            <span className="font-mono text-[9px] uppercase font-bold text-herb block">{slot.label}</span>
                            <p className="text-[9px] text-ink opacity-60">{slot.hint}</p>
                          </div>
                          {isUploading ? (
                            <div className="flex items-center justify-center py-2">
                              <Loader2 className="w-4 h-4 text-turmeric animate-spin" />
                            </div>
                          ) : uploadedUrl ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center space-x-1 text-paprika font-mono text-[8px] justify-center bg-emerald-50 py-1.5 border border-emerald-200 rounded-sm">
                                <CheckCircle2 className="w-3 h-3 text-paprika" />
                                <span className="font-bold">UPLOADED</span>
                              </div>
                              <label className="text-[8px] text-turmeric font-mono hover:underline cursor-pointer block text-center uppercase tracking-wide">
                                Change
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleImageUpload(index, slot.key, e.target.files?.[0])}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          ) : (
                            <label className="bg-paper border border-cardboard hover:border-turmeric text-ink font-body font-bold text-[9px] py-2 px-2 rounded-sm uppercase tracking-wide text-center cursor-pointer block hover:bg-opacity-90 transition-all">
                              Select File
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(index, slot.key, e.target.files?.[0])}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}

            {pets.length < 10 && (
              <button
                type="button"
                onClick={addPet}
                className="bg-paprika hover:opacity-90 text-paper font-mono text-[10px] uppercase px-4 py-2 font-bold rounded-sm cursor-pointer shadow-xs transition-opacity inline-flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Pet</span>
              </button>
            )}

            <div className="pt-6 border-t border-dashed border-cardboard flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-paprika text-paper font-body font-bold text-xs uppercase px-6 py-3 rounded-sm tracking-wide hover:opacity-90 cursor-pointer shadow-xs inline-flex items-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <span>Submit Application</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
