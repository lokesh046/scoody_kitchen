import { useState, useMemo, useCallback } from 'react';
import { Activity } from 'lucide-react';
import { BREED_DATA, type AkcGroup } from '../../constants/breedData';
import { toKilograms, displayWeight, estimateCalories, type WeightUnit, type ActivityLevel } from '../onboarding/mealPlanner';

const WEIGHT_STATUS_TOLERANCE = 0.15;

// Same 7 real AKC groups the Meal Planner shows, in the same order.
const AKC_GROUPS: AkcGroup[] = [
  'Sporting Group',
  'Hound Group',
  'Working Group',
  'Terrier Group',
  'Toy Group',
  'Non-Sporting Group',
  'Herding Group',
];

// The calculator section (Count Their Calories). It used to be a section of the home page; it now lives on its own
// page (/recipe-calculator). Weight, breed lookup and the RER/MER calorie formula are shared with the Meal
// Planner (features/onboarding/mealPlanner.ts) so the two tools never disagree on a dog's numbers.
export function RecipeCalculator() {
  const [dogName, setDogName] = useState('');
  const [weight, setWeight] = useState<number | ''>(16);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('active');
  const [breedQuery, setBreedQuery] = useState('');
  const [breed, setBreed] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<AkcGroup | ''>('');
  const [showBreedDropdown, setShowBreedDropdown] = useState(false);

  const changeWeightUnit = useCallback((unit: WeightUnit) => {
    setWeightUnit((currentUnit) => {
      if (unit === currentUnit) return currentUnit;
      setWeight((currentWeight) => currentWeight === '' ? '' : displayWeight(toKilograms(Number(currentWeight), currentUnit), unit));
      return unit;
    });
  }, []);

  const filteredBreeds = useMemo(() => {
    const query = breedQuery.trim().toLowerCase();
    if (query) return BREED_DATA.filter((b) => b.name.toLowerCase().includes(query)).slice(0, 8);
    if (selectedGroup) return BREED_DATA.filter((b) => b.group === selectedGroup);
    return [];
  }, [breedQuery, selectedGroup]);

  const selectedBreedData = useMemo(() => BREED_DATA.find((b) => b.name === breed) || null, [breed]);

  const weightKg = weight === '' ? 0 : toKilograms(Number(weight), weightUnit);

  const calcResult = useMemo(() => {
    if (!weightKg || weightKg <= 0) return null;
    const calories = estimateCalories(weightKg, activityLevel);
    if (!calories) return null;
    return { calories, rer: Math.round(70 * Math.pow(weightKg, 0.75)) };
  }, [weightKg, activityLevel]);

  const weightStatus: 'above' | 'below' | 'on-track' | null = useMemo(() => {
    if (!selectedBreedData || !calcResult) return null;
    const breedDefault = selectedBreedData.defaultCalories[activityLevel];
    if (!breedDefault) return null;
    const ratio = calcResult.calories / breedDefault;
    if (ratio > 1 + WEIGHT_STATUS_TOLERANCE) return 'above';
    if (ratio < 1 - WEIGHT_STATUS_TOLERANCE) return 'below';
    return 'on-track';
  }, [selectedBreedData, calcResult, activityLevel]);

  const handleSelectBreed = useCallback((name: string, group: AkcGroup, typicalWeightKg: number) => {
    setBreed(name);
    setBreedQuery(name);
    setSelectedGroup(group);
    setShowBreedDropdown(false);
    setWeight(displayWeight(typicalWeightKg, weightUnit));
  }, [weightUnit]);

  const handleSelectGroup = useCallback((group: AkcGroup) => {
    setSelectedGroup((current) => current === group ? '' : group);
    setBreed('');
    setBreedQuery('');
    setShowBreedDropdown(true);
  }, []);

  return (
    <section
      className="bg-paper py-14 md:py-20 px-4 sm:px-6 md:px-8 relative scroll-mt-20 md:scroll-mt-24"
      id="fit-calculator"
      style={{
        backgroundImage: 'radial-gradient(rgba(208,158,107,0.18) 1.2px, transparent 1.2px)',
        backgroundSize: '16px 16px',
      }}
    >
      <div className="max-w-7xl mx-auto text-left relative z-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start lg:items-center">
        <div className="lg:col-span-5 space-y-5 text-center lg:text-left">
          <h2 className="mb-4 lg:mb-8 font-script font-normal text-3xl sm:text-4xl lg:text-[clamp(1.75rem,2.9vw,3.75rem)] lg:whitespace-nowrap tracking-normal text-ink leading-snug">
            Count Their Calories
          </h2>
          <p className="font-body text-base sm:text-lg text-ink opacity-80 leading-relaxed max-w-md mx-auto lg:max-w-none lg:mx-0">
            Pet nutrition is directly proportional to body mass and daily energy output. Search your dog's breed, or browse by group, to compare their needs against a typical dog of that breed.
          </p>
        </div>

        <div className="lg:col-span-7 bg-paperLight border border-ink border-opacity-15 p-6 sm:p-8 rounded-[20px] relative">
          <div className="space-y-5">
            <div className="relative">
              <label htmlFor="calc-breed" className="font-mono text-xs uppercase font-bold text-ink opacity-80 block mb-1.5">
                Breed (Optional)
              </label>
              <input
                id="calc-breed"
                type="text"
                placeholder="Search any breed (e.g. Golden Retriever)"
                value={breedQuery}
                onChange={(e) => {
                  setBreedQuery(e.target.value);
                  setShowBreedDropdown(true);
                  if (breed && e.target.value !== breed) setBreed('');
                }}
                onFocus={() => setShowBreedDropdown(true)}
                onBlur={() => setTimeout(() => setShowBreedDropdown(false), 150)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-ink border-opacity-20 rounded-[10px] bg-transparent font-body text-base text-ink focus:outline-hidden focus:border-turmeric focus:ring-2 focus:ring-turmeric/20 transition-all"
              />
              {showBreedDropdown && filteredBreeds.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-paper border border-ink border-opacity-15 rounded-[10px] max-h-48 overflow-y-auto z-30 shadow-md">
                  {filteredBreeds.map((b) => (
                    <button
                      key={b.name}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectBreed(b.name, b.group, b.typicalWeightKg)}
                      className="w-full text-left px-3.5 py-2.5 text-sm text-ink font-body hover:bg-paper transition-colors cursor-pointer border-b border-ink border-opacity-10 last:border-b-0 flex justify-between items-center gap-2"
                    >
                      <span>{b.name}</span>
                      <span className="text-[11px] opacity-60 font-mono shrink-0">
                        ~{displayWeight(b.typicalWeightKg, weightUnit)} {weightUnit}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {showBreedDropdown && breedQuery.trim() !== '' && filteredBreeds.length === 0 && (
                <p className="mt-1.5 text-xs text-ink opacity-60 font-mono">
                  No breed matches "{breedQuery.trim()}" — check the spelling and try again.
                </p>
              )}
              {breed !== '' && selectedBreedData && (
                <p className="mt-1.5 text-xs text-ink opacity-60 font-mono">
                  Selected: {breed} (typical adult weight ~{displayWeight(selectedBreedData.typicalWeightKg, weightUnit)} {weightUnit})
                </p>
              )}

              <div className="mt-3 space-y-1.5">
                <span className="font-mono text-[10px] uppercase font-bold text-ink opacity-60 block">
                  Or browse by group:
                </span>
                <div className="flex flex-wrap gap-2">
                  {AKC_GROUPS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectGroup(g)}
                      className={`font-mono text-[10px] uppercase tracking-wider px-3 py-2 rounded-[8px] border font-bold cursor-pointer transition-colors ${
                        selectedGroup === g
                          ? 'bg-turmeric border-turmeric text-ink'
                          : 'border-ink border-opacity-20 bg-transparent text-ink opacity-75 hover:opacity-100'
                      }`}
                    >
                      {g.replace(' Group', '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-dashed border-ink border-opacity-15 pt-5">
              <div className="space-y-1.5">
                <div className="flex items-center min-h-[30px]">
                  <label htmlFor="calc-dog-name" className="font-mono text-xs uppercase font-bold text-ink opacity-80 block">Dog's Name (Optional)</label>
                </div>
                <input
                  id="calc-dog-name"
                  type="text"
                  placeholder="e.g. Scooby"
                  value={dogName}
                  onChange={(e) => setDogName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-ink border-opacity-20 rounded-[10px] bg-transparent font-body text-base text-ink focus:outline-hidden focus:border-turmeric focus:ring-2 focus:ring-turmeric/20 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 min-h-[30px]">
                  <label htmlFor="calc-dog-weight" className="font-mono text-xs uppercase font-bold text-ink opacity-80 block">Weight ({weightUnit})</label>
                  <div className="flex gap-1" role="group" aria-label="Weight unit">
                    {(['kg', 'lbs'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        aria-pressed={weightUnit === unit}
                        onClick={() => changeWeightUnit(unit)}
                        className={`min-h-[30px] min-w-[38px] rounded-[6px] border px-2 font-mono text-[11px] font-bold transition-colors ${weightUnit === unit ? 'bg-turmeric border-turmeric text-ink' : 'bg-transparent border-ink border-opacity-20 text-ink opacity-70'}`}
                      >
                        {unit}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="calc-dog-weight"
                  type="number"
                  placeholder={weightUnit === 'kg' ? 'e.g. 16' : 'e.g. 35'}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value !== '' ? Number(e.target.value) : '')}
                  min="0.01"
                  step="0.01"
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-ink border-opacity-20 rounded-[10px] bg-transparent font-body text-base text-ink focus:outline-hidden focus:border-turmeric focus:ring-2 focus:ring-turmeric/20 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="calc-activity-level" className="font-mono text-xs uppercase font-bold text-ink opacity-80 block">Daily Activity Output</label>
              <select
                id="calc-activity-level"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-ink border-opacity-20 rounded-[10px] bg-paperLight font-body text-base text-ink focus:outline-hidden focus:border-turmeric focus:ring-2 focus:ring-turmeric/20 transition-all cursor-pointer"
              >
                <option value="sedentary">Sedentary (Couches &amp; Relaxed Walks)</option>
                <option value="active">Active (Daily Runs, Fetch &amp; Playtime)</option>
                <option value="very_active">Working / Sporting (Constant Agility &amp; Training)</option>
              </select>
            </div>
          </div>

          {calcResult && (
            <div className="mt-6 border-t-2 border-dashed border-ink border-opacity-15 pt-6 space-y-4 animate-fade-in-up">
              <div className="bg-ink bg-opacity-5 p-5 sm:p-6 border border-ink border-opacity-15 rounded-[14px] relative">
                <div className="flex justify-between items-center pb-3 border-b border-dashed border-ink border-opacity-15">
                  <div className="text-left">
                    <span className="font-mono text-xs uppercase font-bold text-turmeric block flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-turmeric animate-pulse inline-block" />
                      <span>Diagnostic Output</span>
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink opacity-60">
                      SUBJECT: {dogName.trim() ? dogName.trim().toUpperCase() : 'PET'} ({weight} {weightUnit.toUpperCase()}{breed ? `, ${breed.toUpperCase()}` : ''})
                    </span>
                  </div>
                  <Activity className="w-5 h-5 text-turmeric shrink-0" />
                </div>

                <div className="space-y-1.5 pt-3 pb-3 border-b border-dashed border-ink border-opacity-15">
                  <div className="flex justify-between text-sm font-mono text-ink opacity-80">
                    <span>Resting Energy (RER):</span>
                    <span>{calcResult.rer} kcal</span>
                  </div>
                  <div className="flex justify-between text-sm font-mono text-ink opacity-80">
                    <span>Activity Multiplier:</span>
                    <span>
                      {activityLevel === 'sedentary' ? '1.0x (Sedentary)' : activityLevel === 'very_active' ? '1.8x (Athletic)' : '1.4x (Active)'}
                    </span>
                  </div>
                  {selectedBreedData && (
                    <div className="flex justify-between text-sm font-mono text-ink opacity-80">
                      <span>{breed} Default:</span>
                      <span>{selectedBreedData.defaultCalories[activityLevel]} kcal</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center pt-3">
                  <span className="font-mono text-sm sm:text-base text-ink uppercase font-bold">Target Daily Demand:</span>
                  <span className="font-mono font-black text-3xl sm:text-5xl text-ink">
                    {calcResult.calories} <span className="text-base sm:text-lg font-semibold opacity-70">kCal / day</span>
                  </span>
                </div>
              </div>

              {weightStatus && weightStatus !== 'on-track' && (
                <div className="border border-paprika bg-paprika/5 p-4 text-left space-y-1.5 rounded-[10px]">
                  <h4 className="font-display font-bold text-sm text-ink">
                    {weightStatus === 'above' ? 'Above the breed comparison' : 'Below the breed comparison'}
                  </h4>
                  <p className="font-body text-xs text-ink opacity-80 leading-relaxed">
                    {weightStatus === 'above'
                      ? `${dogName.trim() || 'Your dog'}'s calorie need is higher than what's typical for a ${breed}. This isn't a diagnosis — individual dogs vary — but it may be worth monitoring portions or checking in with a vet.`
                      : `${dogName.trim() || 'Your dog'}'s calorie need is lower than what's typical for a ${breed}. This isn't a diagnosis — individual dogs vary — but it may be worth checking in with a vet if you're unsure.`}
                  </p>
                </div>
              )}

              {weightStatus === 'on-track' && (
                <div className="border border-turmeric/40 bg-turmeric/10 p-3 text-center rounded-[10px]">
                  <span className="font-mono text-[11px] uppercase font-bold text-ink">
                    &#10003; Close to the breed comparison for a {breed}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </section>
  );
}
