import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Droplets,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { FOOD_DATABASE, FOOD_MAP } from '../data/foods';
import { getEligibleFoods } from '../lib/planEngine';
import { generateId } from '../lib/crypto';
import type {
  DietPreference,
  FoodItem,
  MealSlot,
  MealSlotItem,
  UserVaultData,
} from '../types/schema';
import { DIET_LABELS } from '../types/schema';

interface DietPlannerViewProps {
  vault: UserVaultData;
  todayDate: string;
  onUpdateDietSettings: (diet: DietPreference, allergies: string[]) => void;
  onSwapMealItem: (slotId: string, itemId: string, newFoodId: string) => void;
  onLogMealSlot: (slot: MealSlot) => void;
  onAddWater: (ml: number) => void;
  onAddCustomFood: (food: FoodItem) => void;
}

const ALLERGIES = ['lactose', 'gluten', 'soy', 'nuts', 'eggs', 'fish'];

export function DietPlannerView({
  vault,
  todayDate,
  onUpdateDietSettings,
  onSwapMealItem,
  onLogMealSlot,
  onAddWater,
  onAddCustomFood,
}: DietPlannerViewProps) {
  const np = vault.nutritionProfile;
  const plan = vault.nutritionPlan;
  const todayLog = vault.nutritionLogs[todayDate];

  const [showPrefs, setShowPrefs] = useState(false);
  const [dietDraft, setDietDraft] = useState<DietPreference>(np.diet_preference);
  const [allergiesDraft, setAllergiesDraft] = useState<string[]>(np.allergies_intolerances);

  // Swap modal state
  const [swapTarget, setSwapTarget] = useState<{ slotId: string; item: MealSlotItem } | null>(null);

  // Custom food modal state
  const [showCustomFood, setShowCustomFood] = useState(false);
  const [cfName, setCfName] = useState('');
  const [cfCal, setCfCal] = useState(180);
  const [cfPro, setCfPro] = useState(12);
  const [cfCarb, setCfCarb] = useState(20);
  const [cfFat, setCfFat] = useState(5);

  const allFoodMap = useMemo(() => {
    const map = new Map<string, FoodItem>(FOOD_MAP);
    for (const f of vault.customFoods) map.set(f.id, f);
    return map;
  }, [vault.customFoods]);

  const consumed = useMemo(() => {
    return (todayLog?.meals ?? []).reduce(
      (acc, meal) => {
        for (const it of meal.items) {
          acc.calories += it.computed_calories;
          acc.protein += it.computed_protein_g;
          acc.carbs += it.computed_carbs_g;
          acc.fat += it.computed_fat_g;
        }
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayLog]);

  const loggedMealTypes = useMemo(
    () => new Set((todayLog?.meals ?? []).map((m) => m.meal_type)),
    [todayLog]
  );

  const eligibleFoods = useMemo(
    () => getEligibleFoods(np.diet_preference, np.allergies_intolerances, vault.customFoods),
    [np.diet_preference, np.allergies_intolerances, vault.customFoods]
  );

  const swapCandidates = useMemo(() => {
    if (!swapTarget) return [];
    const current = allFoodMap.get(swapTarget.item.food_item_id);
    const sameGroup = eligibleFoods.filter(
      (f) => f.substitution_group === swapTarget.item.substitution_group && f.id !== current?.id
    );
    if (sameGroup.length > 0) return sameGroup;
    return eligibleFoods.filter((f) => f.id !== current?.id).slice(0, 8);
  }, [swapTarget, eligibleFoods, allFoodMap]);

  const toggleAllergy = (a: string) => {
    setAllergiesDraft((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSavePrefs = () => {
    onUpdateDietSettings(dietDraft, allergiesDraft);
    setShowPrefs(false);
  };

  const handleCreateCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfName.trim()) return;
    const item: FoodItem = {
      id: `custom-${generateId()}`,
      name: cfName.trim(),
      diet_tag: np.diet_preference,
      serving_size_amount: 1,
      serving_size_unit: 'serving',
      calories: Number(cfCal) || 0,
      protein_g: Number(cfPro) || 0,
      carbs_g: Number(cfCarb) || 0,
      fat_g: Number(cfFat) || 0,
      fiber_g: 2,
      allergens: [],
      substitution_group: 'protein_main',
      is_verified: false,
    };
    onAddCustomFood(item);
    setCfName('');
    setShowCustomFood(false);
  };

  const waterMl = todayLog?.water_consumed_ml ?? 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{plan.title}</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Swap any food 1-to-1 within its macro group · {FOOD_DATABASE.length + vault.customFoods.length} items indexed
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomFood(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Custom Food
          </button>
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--border-strong)] transition cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Diet Filter
          </button>
        </div>
      </div>

      {/* Diet Preference Customizer */}
      {showPrefs && (
        <section className="card p-5 sm:p-6 space-y-4 animate-slide-up">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Dietary Preference
            </label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DIET_LABELS) as DietPreference[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDietDraft(d)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    dietDraft === d
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : 'border-[var(--border)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {DIET_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Exclude Allergens / Intolerances
            </label>
            <div className="flex flex-wrap gap-2">
              {ALLERGIES.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergy(a)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                    allergiesDraft.includes(a)
                      ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                      : 'border-[var(--border)] text-[var(--ink-muted)]'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleSavePrefs}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Rebuild Swappable Meal Plan
            </button>
          </div>
        </section>
      )}

      {/* Daily Macro Budget Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Calories', cur: Math.round(consumed.calories), tgt: np.daily_calorie_target, unit: 'kcal', bar: 'bg-[var(--ink)]' },
          { label: 'Protein', cur: Math.round(consumed.protein), tgt: np.daily_protein_target_g, unit: 'g', bar: 'bg-[var(--accent)]' },
          { label: 'Carbs', cur: Math.round(consumed.carbs), tgt: np.daily_carbs_target_g, unit: 'g', bar: 'bg-sky-500' },
          { label: 'Fat', cur: Math.round(consumed.fat), tgt: np.daily_fat_target_g, unit: 'g', bar: 'bg-[var(--amber)]' },
        ].map((m) => {
          const pct = Math.min(100, Math.round((m.cur / Math.max(1, m.tgt)) * 100));
          return (
            <div key={m.label} className="card p-4">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">{m.label}</div>
              <div className="mt-1 font-display text-lg font-bold tabular-nums">
                {m.cur}
                <span className="text-xs font-normal text-[var(--ink-muted)]"> / {m.tgt}{m.unit === 'kcal' ? '' : m.unit}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden mt-2">
                <div className={`h-full rounded-full transition-all ${m.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}

        <div className="card p-4 col-span-2 lg:col-span-1 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-muted)]">Hydration</span>
            <Droplets className="h-3.5 w-3.5 text-sky-500" />
          </div>
          <div className="font-display text-lg font-bold tabular-nums mt-1">
            {(waterMl / 1000).toFixed(2)}L
            <span className="text-xs font-normal text-[var(--ink-muted)]"> / {(np.daily_water_target_ml / 1000).toFixed(1)}L</span>
          </div>
          <button
            type="button"
            onClick={() => onAddWater(250)}
            className="mt-2 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-semibold py-1 hover:bg-sky-500/20 transition cursor-pointer"
          >
            + 250 ml
          </button>
        </div>
      </section>

      {/* Meal Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plan.slots.map((slot) => {
          const isLogged = loggedMealTypes.has(slot.meal_type);
          const slotMacros = slot.items.reduce(
            (acc, si) => {
              const f = allFoodMap.get(si.food_item_id);
              if (!f) return acc;
              acc.cal += f.calories * si.servings;
              acc.p += f.protein_g * si.servings;
              acc.c += f.carbs_g * si.servings;
              acc.f += f.fat_g * si.servings;
              return acc;
            },
            { cal: 0, p: 0, c: 0, f: 0 }
          );

          return (
            <div key={slot.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-display text-base font-bold">{slot.label}</h3>
                    <p className="text-[11px] text-[var(--ink-muted)]">{slot.target_time_window}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold">{Math.round(slotMacros.cal)} kcal</div>
                    <div className="text-[11px] font-semibold text-[var(--accent)]">
                      {Math.round(slotMacros.p)}g P · {Math.round(slotMacros.c)}g C · {Math.round(slotMacros.f)}g F
                    </div>
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  {slot.items.map((si) => {
                    const food = allFoodMap.get(si.food_item_id);
                    if (!food) return null;
                    return (
                      <div
                        key={si.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{food.name}</div>
                          <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                            {si.servings} × {food.serving_size_amount} {food.serving_size_unit} ·{' '}
                            {Math.round(food.calories * si.servings)} kcal ·{' '}
                            {Math.round(food.protein_g * si.servings)}g P
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSwapTarget({ slotId: slot.id, item: si })}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition shrink-0 cursor-pointer"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          Swap
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={isLogged}
                onClick={() => onLogMealSlot(slot)}
                className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
                  isLogged
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] cursor-default'
                    : 'bg-[var(--ink)] text-[var(--surface)] hover:opacity-90 cursor-pointer'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                {isLogged ? 'Logged Today' : 'Mark Meal Eaten'}
              </button>
            </div>
          );
        })}
      </div>

      {/* 1-to-1 Macro Swap Modal */}
      {swapTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="1-to-1 Macro Swap"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
        >
          <div className="card w-full max-w-md p-6 space-y-4 animate-slide-up max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">1-to-1 Macro Swap</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Scaled for {swapTarget.item.servings}× serving · Compatible with {DIET_LABELS[np.diet_preference]}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close swap modal"
                onClick={() => setSwapTarget(null)}
                className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1">
              {swapCandidates.map((cand) => {
                const servings = swapTarget.item.servings;
                const orig = allFoodMap.get(swapTarget.item.food_item_id);
                const scaledCal = Math.round(cand.calories * servings);
                const scaledPro = Math.round(cand.protein_g * servings);
                const pDelta = Math.round((cand.protein_g - (orig?.protein_g ?? 0)) * servings);
                const calDelta = Math.round((cand.calories - (orig?.calories ?? 0)) * servings);
                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      onSwapMealItem(swapTarget.slotId, swapTarget.item.id, cand.id);
                      setSwapTarget(null);
                    }}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 text-left hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30 transition cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold">{cand.name}</div>
                      <div className="text-[11px] text-[var(--ink-muted)] tabular-nums mt-0.5">
                        {servings} × {cand.serving_size_amount} {cand.serving_size_unit} · {scaledCal} kcal · {scaledPro}g P
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-semibold tabular-nums shrink-0">
                      <div className={pDelta >= 0 ? 'text-[var(--accent)]' : 'text-[var(--amber)]'}>
                        {pDelta >= 0 ? '+' : ''}{pDelta}g P
                      </div>
                      <div className="text-[var(--ink-muted)]">
                        {calDelta >= 0 ? '+' : ''}{calDelta} kcal
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Custom Food Modal */}
      {showCustomFood && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Custom Food"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
        >
          <form onSubmit={handleCreateCustomFood} className="card w-full max-w-sm p-6 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Add Custom Food</h3>
              <button
                type="button"
                aria-label="Close custom food modal"
                onClick={() => setShowCustomFood(false)}
                className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">Name</label>
              <input
                type="text"
                required
                value={cfName}
                onChange={(e) => setCfName(e.target.value)}
                placeholder="e.g. Homemade Protein Ladoo"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus-ring"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Calories</label>
                <input
                  type="number"
                  value={cfCal}
                  onChange={(e) => setCfCal(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Protein (g)</label>
                <input
                  type="number"
                  value={cfPro}
                  onChange={(e) => setCfPro(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Carbs (g)</label>
                <input
                  type="number"
                  value={cfCarb}
                  onChange={(e) => setCfCarb(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Fat (g)</label>
                <input
                  type="number"
                  value={cfFat}
                  onChange={(e) => setCfFat(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white py-2.5 text-sm font-semibold cursor-pointer"
            >
              Save to Encrypted Vault
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
