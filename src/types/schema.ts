// TypeScript schema mirroring fitness_architecture_and_schema.md

export type FitnessGoal =
  | 'fat_loss'
  | 'hypertrophy'
  | 'strength'
  | 'endurance'
  | 'mobility_flexibility'
  | 'general_athleticism';

export type ExerciseModality =
  | 'gym_free_weight'
  | 'gym_machine'
  | 'calisthenics_bodyweight'
  | 'calisthenics_weighted'
  | 'yoga_vinyasa'
  | 'yoga_hatha'
  | 'yoga_restorative'
  | 'cardio_hiit'
  | 'mobility';

export type MetricTrackingType =
  | 'weight_and_reps'
  | 'bodyweight_and_reps'
  | 'duration_only'
  | 'duration_and_distance'
  | 'breath_count';

export type DietPreference =
  | 'pure_veg'
  | 'lacto_veg'
  | 'ovo_veg'
  | 'vegan'
  | 'non_veg'
  | 'pescatarian';

export type MealType =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'pre_workout'
  | 'post_workout'
  | 'dinner'
  | 'bedtime_snack';

export type BlockType =
  | 'warmup'
  | 'straight_set'
  | 'superset'
  | 'circuit'
  | 'emom'
  | 'amrap'
  | 'flow_sequence'
  | 'cooldown';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced' | 'athlete';
export type BiologicalSex = 'male' | 'female' | 'other';
export type SetType = 'warmup' | 'working' | 'drop_set' | 'failure' | 'hold';

export interface UserProfile {
  user_id: string;
  display_name: string;
  email: string;
  biological_sex: BiologicalSex;
  date_of_birth: string;
  height_cm: number;
  current_weight_kg: number;
  target_weight_kg: number;
  primary_goal: FitnessGoal;
  experience_level: ExperienceLevel;
  modalities_selected: ExerciseModality[];
  available_equipment: string[];
  days_per_week_available: number;
  updated_at: string;
}

export interface DailyReadinessLog {
  id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  sleep_hours: number;
  sleep_quality_score: number; // 1-5
  muscle_soreness_score: number; // 1 (none) - 5 (severe)
  energy_level_score: number; // 1-5
  stress_score: number; // 1-5
  resting_heart_rate?: number;
  notes?: string;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  sanskrit_name?: string;
  modality: ExerciseModality;
  tracking_type: MetricTrackingType;
  primary_muscle_group: string;
  secondary_muscle_groups: string[];
  equipment_required: string[];
  instructions: string;
  cues: string[];
}

export interface RoutineExercise {
  id: string;
  block_id: string;
  exercise_id: string;
  sequence_order: number;
  target_sets: number;
  target_reps_min?: number;
  target_reps_max?: number;
  target_duration_seconds?: number;
  target_breath_count?: number;
  target_rpe?: number;
  rest_seconds: number;
  prescribed_tempo?: string;
  notes?: string;
}

export interface WorkoutBlock {
  id: string;
  routine_id: string;
  title: string;
  block_type: BlockType;
  sequence_order: number;
  rounds: number;
  rest_between_rounds_seconds: number;
  notes?: string;
  exercises: RoutineExercise[];
}

export interface WorkoutRoutine {
  id: string;
  plan_id: string;
  name: string;
  focus_tag: string;
  day_order: number;
  target_duration_minutes: number;
  blocks: WorkoutBlock[];
}

export interface WorkoutPlan {
  id: string;
  user_id: string;
  title: string;
  description: string;
  is_active: boolean;
  duration_weeks: number;
  generated_by: 'smart_engine' | 'manual';
  routines: WorkoutRoutine[];
  created_at: string;
  updated_at: string;
}

export interface SetLog {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  set_type: SetType;
  reps_completed?: number;
  weight_kg?: number;
  duration_seconds?: number;
  rpe_actual?: number;
  is_completed: boolean;
  created_at: string;
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  routine_id: string;
  routine_name: string;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  session_rating_rpe: number;
  perceived_energy: number;
  notes?: string;
  sets: SetLog[];
}

export interface NutritionProfile {
  user_id: string;
  diet_preference: DietPreference;
  daily_calorie_target: number;
  daily_protein_target_g: number;
  daily_carbs_target_g: number;
  daily_fat_target_g: number;
  daily_fiber_target_g: number;
  daily_water_target_ml: number;
  allergies_intolerances: string[];
  updated_at: string;
}

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  diet_tag: DietPreference;
  serving_size_amount: number;
  serving_size_unit: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  allergens: string[];
  substitution_group: string; // Items sharing a group can swap 1-to-1
  is_verified: boolean;
}

export interface MealSlotItem {
  id: string;
  food_item_id: string;
  servings: number;
  substitution_group: string;
}

export interface MealSlot {
  id: string;
  meal_type: MealType;
  label: string;
  target_time_window: string;
  target_calories: number;
  target_protein_g: number;
  items: MealSlotItem[];
}

export interface NutritionPlan {
  id: string;
  user_id: string;
  title: string;
  is_active: boolean;
  total_target_calories: number;
  slots: MealSlot[];
  created_at: string;
}

export interface MealLogItem {
  id: string;
  food_item_id: string;
  food_name: string;
  servings: number;
  computed_calories: number;
  computed_protein_g: number;
  computed_carbs_g: number;
  computed_fat_g: number;
}

export interface MealLog {
  id: string;
  meal_type: MealType;
  logged_at: string;
  items: MealLogItem[];
}

export interface NutritionLog {
  id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  water_consumed_ml: number;
  meals: MealLog[];
  notes?: string;
}

export interface BodyMetricLog {
  id: string;
  user_id: string;
  logged_date: string;
  weight_kg: number;
  body_fat_percentage?: number;
  waist_circumference_cm?: number;
  chest_circumference_cm?: number;
  hips_circumference_cm?: number;
  arms_circumference_cm?: number;
  notes?: string;
}

export interface PersonalRecord {
  id: string;
  user_id: string;
  exercise_id: string;
  exercise_name: string;
  record_type: 'estimated_1rm' | 'max_reps' | 'longest_hold_seconds';
  record_value: number;
  achieved_at: string;
  set_log_id?: string;
}

// Security metadata stored per account (NO plaintext passwords or MPINs!)
export interface AccountRecord {
  user_id: string;
  display_name: string;
  email: string;
  password_salt: string;
  password_hash: string;
  mpin_length: 4 | 6;
  mpin_salt: string;
  mpin_hash: string;
  vault_salt: string; // Dedicated salt for AES-256-GCM vault key derivation
  auto_lock_minutes: number; // 0 = never, else minutes
  created_at: string;
  last_login_at: string;
}

export interface LockoutState {
  failed_attempts: number;
  locked_until: number | null; // Unix ms
  last_failed_at: number | null;
}

export interface AppPreferences {
  dark_mode: boolean;
  auto_lock_minutes: number;
  unit_system: 'metric';
  hide_sensitive_values: boolean;
}

// Everything encrypted at rest inside localStorage using AES-256-GCM
export interface UserVaultData {
  profile: UserProfile;
  nutritionProfile: NutritionProfile;
  workoutPlans: WorkoutPlan[];
  workoutSessions: WorkoutSession[];
  nutritionPlan: NutritionPlan;
  nutritionLogs: Record<string, NutritionLog>; // keyed by YYYY-MM-DD
  readinessLogs: Record<string, DailyReadinessLog>; // keyed by YYYY-MM-DD
  bodyMetricLogs: BodyMetricLog[];
  personalRecords: PersonalRecord[];
  customFoods: FoodItem[];
  preferences: AppPreferences;
  lastEncryptedAt: string;
}

export const MODALITY_LABELS: Record<ExerciseModality, string> = {
  gym_free_weight: 'Gym Free Weights',
  gym_machine: 'Gym Machines',
  calisthenics_bodyweight: 'Calisthenics',
  calisthenics_weighted: 'Weighted Calisthenics',
  yoga_vinyasa: 'Yoga Vinyasa',
  yoga_hatha: 'Yoga Hatha',
  yoga_restorative: 'Restorative Yoga',
  cardio_hiit: 'Cardio & HIIT',
  mobility: 'Mobility & Rehab',
};

export const DIET_LABELS: Record<DietPreference, string> = {
  pure_veg: 'Pure Veg',
  lacto_veg: 'Lacto Veg (Dairy)',
  ovo_veg: 'Ovo Veg (Eggs)',
  vegan: 'Vegan',
  non_veg: 'Non-Veg',
  pescatarian: 'Pescatarian',
};

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  fat_loss: 'Fat Loss',
  hypertrophy: 'Muscle Gain',
  strength: 'Max Strength',
  endurance: 'Endurance',
  mobility_flexibility: 'Mobility & Flow',
  general_athleticism: 'Hybrid Athlete',
};
