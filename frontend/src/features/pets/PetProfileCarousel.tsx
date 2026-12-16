import { Award, Cake, Cpu, FileText, Heart, Paperclip, PawPrint, Pencil, Scale, Syringe } from 'lucide-react';
import type { PetResponse } from '../../api/pets';
import { categoryForBreed } from '../../constants/breedCategory';

import { PetCardFan } from './PetCardFan';

interface Props {
  pets: PetResponse[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onOpen: (id: number, view: 'profile' | 'health' | 'vaccinations' | 'documents') => void;
  vaccinationsEnabled: boolean;
}

export function PetProfileCarousel({ pets, selectedId, onSelect, onOpen, vaccinationsEnabled }: Props) {
  const index = Math.max(0, pets.findIndex(pet => pet.id === selectedId));
  const pet = pets[index];
  const category = pet.species.toLowerCase() === 'dog' && (pet.category || categoryForBreed(pet.breed));
  const rows = [
    { label: 'Species', value: pet.species, Icon: PawPrint },
    ...(category ? [{ label: 'Category', value: category, Icon: Award }] : []),
    { label: 'Breed', value: pet.breed || 'Not recorded', Icon: Award },
    { label: 'Gender', value: pet.gender || 'Unknown', Icon: Heart },
    { label: 'Weight', value: pet.weight != null ? `${pet.weight} kg` : 'Not recorded', Icon: Scale },
    { label: 'Birthday', value: pet.date_of_birth ? new Date(pet.date_of_birth).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Not recorded', Icon: Cake },
    { label: 'Microchip', value: pet.microchip_number || 'Not recorded', Icon: Cpu },
  ];
  const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-cardboard bg-paperLight px-3 text-sm font-bold text-ink hover:border-turmeric';
  return (
    <section className="pet-profile-carousel mx-auto w-full max-w-2xl space-y-4" aria-label="Pet profiles">
      <PetCardFan pets={pets} index={index} onSelect={onSelect} />
      <article className="rounded-md border border-cardboard bg-paperLight px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-3 border-b border-cardboard/60 pb-2">
          <h2 className="min-w-0 break-words font-display text-2xl font-black text-ink">{pet.name}</h2>
          <button type="button" aria-label={`Edit ${pet.name}’s profile`} onClick={() => onOpen(pet.id, 'profile')} className="grid size-11 shrink-0 place-items-center rounded-sm text-ink hover:bg-paper"><Pencil size={18} /></button>
        </div>
        <dl className="divide-y divide-dotted divide-cardboard/70 font-mono text-xs font-bold uppercase text-ink sm:text-sm">
          {rows.map(({ label, value, Icon }) => <div key={label} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="flex items-center gap-2"><Icon className="size-4 shrink-0 text-turmeric" />{label}</dt>
            <dd className="min-w-0 break-words text-right">{value}</dd>
          </div>)}
        </dl>
      </article>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={secondary + ' flex-1'} onClick={() => onOpen(pet.id, 'documents')}><Paperclip size={16} />Documents</button>
        <button type="button" onClick={() => onOpen(pet.id, 'health')} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-ink px-3 text-sm font-bold text-paper hover:bg-ink/90"><FileText size={16} />Medical records</button>
        {vaccinationsEnabled && <button type="button" className={secondary + ' flex-1'} onClick={() => onOpen(pet.id, 'vaccinations')}><Syringe size={16} />Vaccinations</button>}
      </div>
    </section>
  );
}
