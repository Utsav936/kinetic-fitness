import { EXERCISE_LIBRARY } from '../data/exercises';
import { FOOD_DATABASE, isFoodCompatibleWithDiet } from '../data/foods';
import { generateId } from './crypto';
import type {
  DailyReadinessLog,
  DietPreference,
  Exercise,
  ExerciseModality,
  FitnessGoal,
  FoodItem,
  MealSlot,
  NutritionPlan,
  NutritionProfile,
  RoutineExercise,
  UserProfile,
  UserVaultData,
  WorkoutBlock,
  WorkoutPlan,
  WorkoutRoutine,
} from '../types/schema';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getAgeFromDob(dob: string): number {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 27;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return Math.max(14, Math.min(90, age));
}

// ============================================================================
// READINESS EVALUATION (Adaptive Feedback Loop)
// ============================================================================
export interface ReadinessEvaluation {
  score: number; // 0-100
  status: 'optimal' | 'moderate' | 'recover';
  headline: string;
  recommendation: string;
  actionType: 'train_as_planned' | 'reduce_volume' | 'swap_yoga';
}

export function evaluateReadiness(log?: DailyReadinessLog): ReadinessEvaluation {
  if (!log) {
    return {
      score: 0,
      status: 'moderate',
      headline: 'Check in to adapt today',
      recommendation: 'Log sleep, soreness & energy to tailor today’s intensity.',
      actionType: 'train_as_planned',
    };
  }
  const sleepHoursScore = Math.min(1, Math.max(0, (log.sleep_hours - 3.5) / 4.5)); // 8h = 1.0
  const qualityScore = (log.sleep_quality_score - 1) / 4;
  const energyScore = (log.energy_level_score - 1) / 4;
  const sorenessScore = (5 - log.muscle_soreness_score) / 4; // lower soreness = higher score
  const stressScore = (5 - log.stress_score) / 4;

  const weighted =
    sleepHoursScore * 0.25 +
    qualityScore * 0.2 +
    energyScore * 0.25 +
    sorenessScore * 0.15 +
    stressScore * 0.15;

  const score = Math.round(weighted * 100);

  if (score >= 72) {
    return {
      score,
      status: 'optimal',
      headline: 'Primed to perform',
      recommendation: 'Full intensity cleared. Push progressive overload or crisp skill holds today.',
      actionType: 'train_as_planned',
    };
  }
  if (score >= 48) {
    return {
      score,
      status: 'moderate',
      headline: 'Moderate recovery',
      recommendation: 'Trim working volume by ~20% (RPE 7 max) and keep an extra 5 min of mobility cool-down.',
      actionType: 'reduce_volume',
    };
  }
  return {
    score,
    status: 'recover',
    headline: 'Recovery day advised',
    recommendation:
      'High fatigue detected. Swap heavy lifting or circuits for restorative yoga & box breathing today.',
    actionType: 'swap_yoga',
  };
}

// ============================================================================
// SMART WORKOUT PLAN GENERATOR (Hybrid Gym + Home + Calisthenics + Yoga)
// ============================================================================

function pickExercises(
  allowedModalities: ExerciseModality[],
  primaryMuscles: string[],
  limit: number,
  excludeIds: Set<string>
): Exercise[] {
  const matches = EXERCISE_LIBRARY.filter(
    (ex) =>
      allowedModalities.includes(ex.modality) &&
      primaryMuscles.includes(ex.primary_muscle_group) &&
      !excludeIds.has(ex.id)
  );
  if (matches.length >= limit) return matches.slice(0, limit);

  // Fallback across broader set if user selected narrow modalities
  const fallback = EXERCISE_LIBRARY.filter(
    (ex) => primaryMuscles.includes(ex.primary_muscle_group) && !excludeIds.has(ex.id)
  );
  const combined = [...matches, ...fallback.filter((f) => !matches.some((m) => m.id === f.id))];
  return combined.slice(0, limit);
}

function buildRoutineExercise(
  blockId: string,
  ex: Exercise,
  order: number,
  goal: FitnessGoal
): RoutineExercise {
  const base: RoutineExercise = {
    id: generateId(),
    block_id: blockId,
    exercise_id: ex.id,
    sequence_order: order,
    target_sets: goal === 'strength' ? 4 : 3,
    rest_seconds: goal === 'strength' ? 120 : goal === 'fat_loss' ? 60 : 75,
    target_rpe: goal === 'strength' ? 8.5 : 8,
  };

  if (ex.tracking_type === 'weight_and_reps') {
    base.target_reps_min = goal === 'strength' ? 4 : goal === 'hypertrophy' ? 8 : 10;
    base.target_reps_max = goal === 'strength' ? 6 : goal === 'hypertrophy' ? 12 : 14;
    base.prescribed_tempo = goal === 'hypertrophy' ? '3-0-1-0' : '2-1-1-0';
  } else if (ex.tracking_type === 'bodyweight_and_reps') {
    base.target_reps_min = 8;
    base.target_reps_max = goal === 'endurance' ? 18 : 12;
  } else if (ex.tracking_type === 'duration_only') {
    base.target_sets = 3;
    base.target_duration_seconds = ex.modality.startsWith('yoga') ? 60 : 35;
    base.rest_seconds = 45;
  } else if (ex.tracking_type === 'breath_count') {
    base.target_sets = 2;
    base.target_breath_count = 6;
    base.rest_seconds = 20;
  } else if (ex.tracking_type === 'duration_and_distance') {
    base.target_sets = 1;
    base.target_duration_seconds = 1200; // 20 min
    base.rest_seconds = 0;
  }

  return base;
}

export function generateWorkoutPlan(profile: UserProfile): WorkoutPlan {
  const planId = generateId();
  const modalities: ExerciseModality[] =
    profile.modalities_selected.length > 0
      ? profile.modalities_selected
      : ['gym_free_weight', 'calisthenics_bodyweight', 'yoga_vinyasa'];

  const hasGym = modalities.some((m) => m === 'gym_free_weight' || m === 'gym_machine');
  const hasCali = modalities.some((m) => m.startsWith('calisthenics'));
  const hasYoga = modalities.some((m) => m.startsWith('yoga'));
  const hasCardio = modalities.includes('cardio_hiit');

  const days = Math.min(6, Math.max(2, profile.days_per_week_available || 4));
  const usedGlobal = new Set<string>();

  const makeRoutine = (
    name: string,
    focusTag: string,
    dayOrder: number,
    targetMin: number,
    strengthMuscles: string[],
    accessoryMuscles: string[],
    includeFlowEnd: boolean,
    isYogaPrimary = false
  ): WorkoutRoutine => {
    const routineId = generateId();
    const blocks: WorkoutBlock[] = [];
    const localUsed = new Set<string>();

    // Warmup block
    const warmId = generateId();
    const warmEx = isYogaPrimary
      ? EXERCISE_LIBRARY.filter((e) => e.id === 'ex-cat-cow' || e.id === 'ex-surya-namaskar')
      : EXERCISE_LIBRARY.filter((e) => e.id === 'ex-worlds-greatest' || e.id === 'ex-cat-cow');
    blocks.push({
      id: warmId,
      routine_id: routineId,
      title: isYogaPrimary ? 'Grounding & Breath Prep' : 'Dynamic Warm-Up',
      block_type: 'warmup',
      sequence_order: 1,
      rounds: 1,
      rest_between_rounds_seconds: 30,
      exercises: warmEx.map((ex, i) => ({
        ...buildRoutineExercise(warmId, ex, i + 1, profile.primary_goal),
        target_sets: 1,
      })),
    });

    if (isYogaPrimary) {
      const flowId = generateId();
      const flowEx = EXERCISE_LIBRARY.filter((e) =>
        ['ex-surya-namaskar', 'ex-downward-dog', 'ex-warrior-two', 'ex-bridge-pose'].includes(e.id)
      );
      blocks.push({
        id: flowId,
        routine_id: routineId,
        title: 'Vinyasa & Hatha Flow Sequence',
        block_type: 'flow_sequence',
        sequence_order: 2,
        rounds: 2,
        rest_between_rounds_seconds: 45,
        notes: 'Keep transitions fluid and nasal breathing steady.',
        exercises: flowEx.map((ex, i) => buildRoutineExercise(flowId, ex, i + 1, profile.primary_goal)),
      });
    } else {
      // Main block
      const mainId = generateId();
      const mainPicks = pickExercises(modalities, strengthMuscles, 2, localUsed);
      mainPicks.forEach((e) => {
        localUsed.add(e.id);
        usedGlobal.add(e.id);
      });
      blocks.push({
        id: mainId,
        routine_id: routineId,
        title: hasGym ? 'Primary Strength Block' : 'Calisthenics Skill & Strength',
        block_type: 'straight_set',
        sequence_order: 2,
        rounds: 1,
        rest_between_rounds_seconds: 90,
        exercises: mainPicks.map((ex, i) => buildRoutineExercise(mainId, ex, i + 1, profile.primary_goal)),
      });

      // Superset / Circuit block
      const accId = generateId();
      const accPicks = pickExercises(modalities, accessoryMuscles, 2, localUsed);
      accPicks.forEach((e) => localUsed.add(e.id));
      if (accPicks.length > 0) {
        blocks.push({
          id: accId,
          routine_id: routineId,
          title: hasCali ? 'Hybrid Superset & Core' : 'Accessory Superset',
          block_type: hasCardio ? 'circuit' : 'superset',
          sequence_order: 3,
          rounds: 3,
          rest_between_rounds_seconds: 60,
          exercises: accPicks.map((ex, i) => ({
            ...buildRoutineExercise(accId, ex, i + 1, profile.primary_goal),
            target_sets: 3,
          })),
        });
      }

      if (hasCardio && dayOrder % 2 === 0) {
        const condId = generateId();
        const condEx = EXERCISE_LIBRARY.filter((e) => e.id === 'ex-mountain-climber' || e.id === 'ex-jump-rope');
        blocks.push({
          id: condId,
          routine_id: routineId,
          title: 'Metabolic Finisher',
          block_type: 'circuit',
          sequence_order: 4,
          rounds: 3,
          rest_between_rounds_seconds: 45,
          exercises: condEx.map((ex, i) => ({
            ...buildRoutineExercise(condId, ex, i + 1, profile.primary_goal),
            target_sets: 1,
            target_duration_seconds: 40,
          })),
        });
      }
    }

    // Cooldown / Yoga Finish
    const coolId = generateId();
    const coolEx =
      includeFlowEnd || hasYoga || isYogaPrimary
        ? EXERCISE_LIBRARY.filter((e) => ['ex-pigeon-pose', 'ex-childs-pose', 'ex-box-breathing'].includes(e.id))
        : EXERCISE_LIBRARY.filter((e) => ['ex-hip-9090', 'ex-box-breathing'].includes(e.id));
    blocks.push({
      id: coolId,
      routine_id: routineId,
      title: isYogaPrimary ? 'Restorative Savasana & Breath' : 'Decompression & Mobility',
      block_type: 'cooldown',
      sequence_order: blocks.length + 1,
      rounds: 1,
      rest_between_rounds_seconds: 0,
      exercises: coolEx.map((ex, i) => ({
        ...buildRoutineExercise(coolId, ex, i + 1, profile.primary_goal),
        target_sets: 1,
      })),
    });

    return {
      id: routineId,
      plan_id: planId,
      name,
      focus_tag: focusTag,
      day_order: dayOrder,
      target_duration_minutes: targetMin,
      blocks,
    };
  };

  const routines: WorkoutRoutine[] = [];
  if (days === 2) {
    routines.push(
      makeRoutine('Full Body A · Strength & Core', 'Hybrid Full Body', 1, 55, ['chest', 'quads'], ['back', 'core'], hasYoga),
      makeRoutine('Full Body B · Hinge, Pull & Flow', 'Strength + Flow', 2, 55, ['hamstrings', 'back'], ['shoulders', 'hips'], true)
    );
  } else if (days === 3) {
    routines.push(
      makeRoutine('Day 1 · Push & Core Control', 'Push', 1, 55, ['chest', 'shoulders'], ['core', 'triceps'], hasYoga),
      makeRoutine('Day 2 · Pull & Athletic Flow', 'Pull + Yoga', 2, 55, ['back', 'rear_delts'], ['hips', 'hamstrings'], true),
      makeRoutine('Day 3 · Lower Power & Mobility', 'Legs', 3, 60, ['quads', 'hamstrings'], ['glutes', 'core'], hasYoga)
    );
  } else if (days === 4) {
    routines.push(
      makeRoutine('Day 1 · Upper Push & Handstand Prep', 'Push + Skill', 1, 60, ['chest', 'shoulders'], ['core', 'hips'], false),
      makeRoutine('Day 2 · Lower Strength & Hinge', 'Legs + Power', 2, 60, ['quads', 'hamstrings'], ['core', 'glutes'], false),
      makeRoutine('Day 3 · Vinyasa Flow & Recovery', 'Yoga + Mobility', 3, 40, ['spine'], ['hips'], true, true),
      makeRoutine('Day 4 · Upper Pull & Conditioning', 'Pull + Engine', 4, 55, ['back', 'rear_delts'], ['shoulders', 'core'], hasYoga)
    );
  } else if (days === 5) {
    routines.push(
      makeRoutine('Day 1 · Push Strength', 'Chest + Shoulders', 1, 55, ['chest', 'shoulders'], ['core'], false),
      makeRoutine('Day 2 · Pull & Scapular Control', 'Back + Arms', 2, 55, ['back', 'rear_delts'], ['core'], false),
      makeRoutine('Day 3 · Lower Body Power', 'Quads + Glutes', 3, 60, ['quads', 'hamstrings'], ['core'], false),
      makeRoutine('Day 4 · Yoga Flow & Joint Longevity', 'Yoga + Rehab', 4, 45, ['spine'], ['hips'], true, true),
      makeRoutine('Day 5 · Hybrid Athletic Circuit', 'Full Body', 5, 50, ['chest', 'back'], ['cardio', 'core'], hasYoga)
    );
  } else {
    routines.push(
      makeRoutine('Day 1 · Push Power', 'Push', 1, 55, ['chest', 'shoulders'], ['core'], false),
      makeRoutine('Day 2 · Pull Strength', 'Pull', 2, 55, ['back', 'rear_delts'], ['core'], false),
      makeRoutine('Day 3 · Lower Quads Focus', 'Legs A', 3, 55, ['quads'], ['core', 'hips'], false),
      makeRoutine('Day 4 · Restorative Yoga & Breath', 'Active Recovery', 4, 40, ['spine'], ['hips'], true, true),
      makeRoutine('Day 5 · Upper Hybrid Calisthenics', 'Upper Skill', 5, 50, ['chest', 'back'], ['shoulders', 'core'], false),
      makeRoutine('Day 6 · Posterior Chain & Conditioning', 'Legs B + Cardio', 6, 55, ['hamstrings', 'glutes'], ['cardio', 'core'], hasYoga)
    );
  }

  const labelTags = [hasGym ? 'Gym' : null, hasCali ? 'Calisthenics' : null, hasYoga ? 'Yoga' : null, hasCardio ? 'HIIT' : null]
    .filter(Boolean)
    .join(' · ');

  return {
    id: planId,
    user_id: profile.user_id,
    title: `${days}-Day ${labelTags || 'Hybrid'} Blueprint`,
    description: `Tailored for ${profile.primary_goal.replace('_', ' ')} across ${days} structured sessions/week with adaptive recovery blocks.`,
    is_active: true,
    duration_weeks: 6,
    generated_by: 'smart_engine',
    routines,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

// ============================================================================
// SMART NUTRITION TARGETS & SWAPPABLE MEAL PLAN GENERATOR
// ============================================================================

export function computeNutritionTargets(
  profile: UserProfile,
  dietPreference: DietPreference,
  allergies: string[]
): NutritionProfile {
  const age = getAgeFromDob(profile.date_of_birth);
  // Mifflin-St Jeor BMR
  const sexOffset = profile.biological_sex === 'female' ? -161 : 5;
  const bmr = 10 * profile.current_weight_kg + 6.25 * profile.height_cm - 5 * age + sexOffset;

  const activityMultiplier =
    profile.days_per_week_available >= 5 ? 1.62 : profile.days_per_week_available >= 3 ? 1.48 : 1.32;
  let tdee = Math.round(bmr * activityMultiplier);

  if (profile.primary_goal === 'fat_loss') tdee -= 400;
  else if (profile.primary_goal === 'hypertrophy') tdee += 280;
  else if (profile.primary_goal === 'strength') tdee += 180;

  const daily_calorie_target = Math.max(1400, Math.round(tdee / 10) * 10);

  // Protein multiplier (slightly tempered for pure vegan realism while remaining high-value)
  const proteinPerKg = profile.primary_goal === 'fat_loss' ? 2.0 : profile.primary_goal === 'hypertrophy' ? 1.9 : 1.75;
  const daily_protein_target_g = Math.round(profile.current_weight_kg * proteinPerKg);
  const daily_fat_target_g = Math.round((daily_calorie_target * 0.26) / 9);
  const remainingCalories = Math.max(300, daily_calorie_target - daily_protein_target_g * 4 - daily_fat_target_g * 9);
  const daily_carbs_target_g = Math.round(remainingCalories / 4);
  const daily_water_target_ml = Math.round((profile.current_weight_kg * 38) / 100) * 100;

  return {
    user_id: profile.user_id,
    diet_preference: dietPreference,
    daily_calorie_target,
    daily_protein_target_g,
    daily_carbs_target_g,
    daily_fat_target_g,
    daily_fiber_target_g: 32,
    daily_water_target_ml,
    allergies_intolerances: allergies,
    updated_at: new Date().toISOString(),
  };
}

export function getEligibleFoods(
  dietPreference: DietPreference,
  allergies: string[],
  customFoods: FoodItem[] = []
): FoodItem[] {
  const allergySet = new Set(allergies.map((a) => a.toLowerCase()));
  return [...FOOD_DATABASE, ...customFoods].filter((food) => {
    if (!isFoodCompatibleWithDiet(food.diet_tag, dietPreference)) return false;
    return !food.allergens.some((a) => allergySet.has(a.toLowerCase()));
  });
}

function pickFoodFromGroup(
  eligible: FoodItem[],
  group: string,
  preferredIndex = 0,
  fallbackId?: string
): FoodItem | undefined {
  const groupItems = eligible.filter((f) => f.substitution_group === group);
  if (groupItems.length > 0) {
    return groupItems[preferredIndex % groupItems.length];
  }
  if (fallbackId) {
    const exact = eligible.find((f) => f.id === fallbackId);
    if (exact) return exact;
  }
  return eligible[0];
}

export function generateNutritionPlan(
  nutritionProfile: NutritionProfile,
  customFoods: FoodItem[] = []
): NutritionPlan {
  const eligible = getEligibleFoods(
    nutritionProfile.diet_preference,
    nutritionProfile.allergies_intolerances,
    customFoods
  );

  const pick = (group: string, idx: number, servings = 1) => {
    const food = pickFoodFromGroup(eligible, group, idx);
    if (!food) return null;
    return {
      id: generateId(),
      food_item_id: food.id,
      servings,
      substitution_group: food.substitution_group,
    };
  };

  const makeSlot = (
    meal_type: MealSlot['meal_type'],
    label: string,
    target_time_window: string,
    share: number,
    picks: Array<ReturnType<typeof pick>>
  ): MealSlot => ({
    id: generateId(),
    meal_type,
    label,
    target_time_window,
    target_calories: Math.round(nutritionProfile.daily_calorie_target * share),
    target_protein_g: Math.round(nutritionProfile.daily_protein_target_g * share),
    items: picks.filter((x): x is NonNullable<typeof x> => x !== null),
  });

  const slots: MealSlot[] = [
    makeSlot('breakfast', 'Breakfast Fuel', '08:00 – 09:30', 0.24, [
      pick('carb_base', 0, 1),
      pick('protein_main', 1, 1),
      pick('fruit_energy', 1, 1),
    ]),
    makeSlot('lunch', 'High-Protein Lunch', '13:00 – 14:30', 0.30, [
      pick('protein_main', 0, 1.5),
      pick('legume_base', 0, 1),
      pick('carb_base', 1, 1),
      pick('greens', 0, 1),
    ]),
    makeSlot('post_workout', 'Pre / Post-Workout', '17:30 – 18:30', 0.18, [
      pick('protein_shake', 0, 1),
      pick('fruit_energy', 0, 1),
      pick('healthy_fat', 0, 1),
    ]),
    makeSlot('dinner', 'Recovery Dinner', '20:00 – 21:30', 0.28, [
      pick('protein_main', 2, 1.5),
      pick('carb_base', 2, 1),
      pick('greens', 1, 1),
      pick('healthy_fat', 1, 1),
    ]),
  ];

  const dietTitles: Record<DietPreference, string> = {
    pure_veg: 'Pure Veg Macro-Smart Plan',
    lacto_veg: 'Lacto-Veg High-Protein Plan',
    ovo_veg: 'Ovo-Veg Lean Performance Plan',
    vegan: '100% Plant-Based Athletic Plan',
    non_veg: 'High-Protein Omnivore Plan',
    pescatarian: 'Pescatarian Omega-Rich Plan',
  };

  return {
    id: generateId(),
    user_id: nutritionProfile.user_id,
    title: dietTitles[nutritionProfile.diet_preference],
    is_active: true,
    total_target_calories: nutritionProfile.daily_calorie_target,
    slots,
    created_at: new Date().toISOString(),
  };
}

// Creates a clean, realistic initial encrypted vault upon account onboarding
export function createInitialVault(params: {
  profile: UserProfile;
  dietPreference: DietPreference;
  allergies: string[];
}): UserVaultData {
  const workoutPlan = generateWorkoutPlan(params.profile);
  const nutritionProfile = computeNutritionTargets(params.profile, params.dietPreference, params.allergies);
  const nutritionPlan = generateNutritionPlan(nutritionProfile);
  const today = todayIsoDate();

  return {
    profile: params.profile,
    nutritionProfile,
    workoutPlans: [workoutPlan],
    workoutSessions: [],
    nutritionPlan,
    nutritionLogs: {
      [today]: {
        id: generateId(),
        user_id: params.profile.user_id,
        log_date: today,
        water_consumed_ml: 0,
        meals: [],
      },
    },
    readinessLogs: {},
    bodyMetricLogs: [
      {
        id: generateId(),
        user_id: params.profile.user_id,
        logged_date: today,
        weight_kg: params.profile.current_weight_kg,
        notes: 'Initial baseline',
      },
    ],
    personalRecords: [],
    customFoods: [],
    preferences: {
      dark_mode: false,
      auto_lock_minutes: 5,
      unit_system: 'metric',
      hide_sensitive_values: false,
    },
    lastEncryptedAt: new Date().toISOString(),
  };
}
