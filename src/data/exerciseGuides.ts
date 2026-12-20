export type DiagramArchetype =
  | 'bench_press'
  | 'squat'
  | 'hinge'
  | 'row'
  | 'overhead_press'
  | 'lateral_raise'
  | 'pullup'
  | 'pushup'
  | 'dip'
  | 'lsit'
  | 'hollow_hold'
  | 'plank'
  | 'leg_press'
  | 'leg_curl'
  | 'split_squat'
  | 'surya_flow'
  | 'downward_dog'
  | 'warrior_two'
  | 'pigeon_pose'
  | 'childs_pose'
  | 'breathing'
  | 'bridge_pose'
  | 'cat_cow'
  | 'lunge_twist'
  | 'hip_9090'
  | 'jump_rope'
  | 'mountain_climber'
  | 'run';

export interface ExerciseVisualGuide {
  archetype: DiagramArchetype;
  startLabel: string;
  peakLabel: string;
  breathing: string;
  tempoHint: string;
  mistakes: [string, string];
  regression: string;
}

const DEFAULT_GUIDE: ExerciseVisualGuide = {
  archetype: 'squat',
  startLabel: 'Balanced setup with engaged core',
  peakLabel: 'Controlled full range of motion',
  breathing: 'Inhale on setup · Exhale on effort',
  tempoHint: '2s lower · 1s pause · 1s return',
  mistakes: ['Rushing the lowering phase', 'Losing neutral spine posture'],
  regression: 'Reduce load or range of motion until control feels effortless.',
};

export const EXERCISE_GUIDES: Record<string, ExerciseVisualGuide> = {
  'ex-barbell-bench': {
    archetype: 'bench_press',
    startLabel: 'Bar stacked over shoulders, feet rooted',
    peakLabel: 'Touch mid-chest with ~45° elbows',
    breathing: 'Inhale down · Exhale as you press up',
    tempoHint: '2s lower · 1s pause · 1s drive',
    mistakes: ['Flaring elbows out to 90°', 'Bouncing the bar off your sternum'],
    regression: 'Use light dumbbells or perform elevated push-ups first.',
  },
  'ex-db-incline-press': {
    archetype: 'bench_press',
    startLabel: '30° bench, dumbbells stacked vertically',
    peakLabel: 'Deep stretch above upper chest',
    breathing: 'Inhale lowering · Exhale pressing up',
    tempoHint: '3s lower · 0s bounce · 1s press',
    mistakes: ['Setting bench too steep (turns into shoulder press)', 'Shrugging ears upward'],
    regression: 'Lower the load and pause 1 second at the bottom stretch.',
  },
  'ex-barbell-squat': {
    archetype: 'squat',
    startLabel: 'Tall stance, bar anchored across upper back',
    peakLabel: 'Hips below parallel, knees over toes',
    breathing: 'Big breath & brace down · Exhale past sticking point',
    tempoHint: '3s descend · 1s hold · Drive up',
    mistakes: ['Knees caving inward (valgus)', 'Rounding lower back at the bottom'],
    regression: 'Swap for Goblet Squat or Bodyweight Box Squat to build depth.',
  },
  'ex-rdl': {
    archetype: 'hinge',
    startLabel: 'Hip-width stance, soft knee bend, neutral spine',
    peakLabel: 'Push hips back until deep hamstring stretch',
    breathing: 'Inhale on hinge back · Exhale standing tall',
    tempoHint: '3s hinge · 1s stretch · Crisp lockout',
    mistakes: ['Squatting instead of hinging hips back', 'Letting bar drift away from shins'],
    regression: 'Practice wall-tap hip hinges with light dumbbells.',
  },
  'ex-db-row': {
    archetype: 'row',
    startLabel: 'Flat back braced on bench, arm hanging long',
    peakLabel: 'Drive elbow back toward hip pocket',
    breathing: 'Inhale reaching down · Exhale pulling up',
    tempoHint: '1s pull · 1s squeeze · 2s lower',
    mistakes: ['Yanking torso upward with momentum', 'Pulling vertically toward your shoulder'],
    regression: 'Use chest-supported rows or reduce dumbbell weight.',
  },
  'ex-ohp': {
    archetype: 'overhead_press',
    startLabel: 'Bar at upper chest, forearms vertical, glutes tight',
    peakLabel: 'Press straight overhead with ears beside arms',
    breathing: 'Brace & exhale past forehead · Inhale down',
    tempoHint: '2s lower · Brief pause · Strong drive',
    mistakes: ['Over-arching lower back', 'Pressing the bar forward instead of vertical'],
    regression: 'Perform seated dumbbell shoulder press for extra torso stability.',
  },
  'ex-goblet-squat': {
    archetype: 'squat',
    startLabel: 'Hold dumbbell tight to chest, elbows tucked',
    peakLabel: 'Deep upright squat, heels stay planted',
    breathing: 'Inhale descending · Exhale rising up',
    tempoHint: '3s lower · 1s pause · 1s stand',
    mistakes: ['Letting heels lift off floor', 'Collapsing chest forward'],
    regression: 'Elevate heels slightly on thin plates or squat to a bench.',
  },
  'ex-db-lateral-raise': {
    archetype: 'lateral_raise',
    startLabel: 'Light dumbbells at sides, soft elbow bend',
    peakLabel: 'Sweep slightly forward to shoulder height',
    breathing: 'Exhale lifting out · Inhale lowering slowly',
    tempoHint: '1s raise · 1s hold · 3s lower',
    mistakes: ['Swinging hips to heave the weight', 'Raising palms higher than elbows'],
    regression: 'Use a lighter weight and focus on strict pause at top.',
  },
  'ex-db-rdl': {
    archetype: 'hinge',
    startLabel: 'Kickstand rear toe back, 80% load on front leg',
    peakLabel: 'Hinge hips straight back with square pelvis',
    breathing: 'Inhale hinge back · Exhale squeeze glute up',
    tempoHint: '3s lower · 1s stretch · 1s return',
    mistakes: ['Rotating open toward the back hip', 'Rounding mid-back at bottom'],
    regression: 'Keep both feet even for a standard two-leg dumbbell RDL.',
  },
  'ex-lat-pulldown': {
    archetype: 'pullup',
    startLabel: 'Full overhead stretch, slight 10° lean back',
    peakLabel: 'Pull bar smoothly to upper collarbone',
    breathing: 'Exhale pulling down · Inhale returning slow',
    tempoHint: '1s pull · 1s squeeze · 2–3s rise',
    mistakes: ['Leaning far back like a row', 'Shrugging traps at the top'],
    regression: 'Use a lighter pin weight and master slow scapular depression.',
  },
  'ex-cable-row': {
    archetype: 'row',
    startLabel: 'Sit tall with neutral chest, arms extended',
    peakLabel: 'Pull handle cleanly into lower sternum',
    breathing: 'Exhale pulling in · Inhale extending forward',
    tempoHint: '1s pull · 1s hold · 2s return',
    mistakes: ['Rocking torso excessively backward', 'Cutting short the bottom stretch'],
    regression: 'Pause 2 seconds at peak contraction with lighter load.',
  },
  'ex-leg-press': {
    archetype: 'leg_press',
    startLabel: 'Feet shoulder-width on sled, pelvis flat on pad',
    peakLabel: 'Lower to ~95° knee bend without tailbone lift',
    breathing: 'Inhale lowering · Exhale pushing evenly',
    tempoHint: '2–3s lower · Smooth drive up',
    mistakes: ['Snapping knees into full hard lockout', 'Letting lower back curl off seat'],
    regression: 'Reduce range slightly until hips stay glued to backrest.',
  },
  'ex-face-pull': {
    archetype: 'row',
    startLabel: 'Grip rope at chest/face height, step back taut',
    peakLabel: 'Pull toward forehead with thumbs rotating back',
    breathing: 'Exhale pulling wide · Inhale slow return',
    tempoHint: '1s pull · 1s peak hold · 2s release',
    mistakes: ['Pulling elbows down low near ribs', 'Using momentum from hips'],
    regression: 'Perform with a light resistance band for pure shoulder health.',
  },
  'ex-leg-curl': {
    archetype: 'leg_curl',
    startLabel: 'Thigh pad locked snug, knees extended cleanly',
    peakLabel: 'Curl heels deep beneath seat with pause',
    breathing: 'Exhale curling down · Inhale returning slow',
    tempoHint: '1s curl · 1s squeeze · 3s eccentric',
    mistakes: ['Bouncing off the bottom stop', 'Lifting hips out of seat'],
    regression: 'Lower weight and hold peak contraction for 2 seconds.',
  },
  'ex-pushup': {
    archetype: 'pushup',
    startLabel: 'Rigid plank, palms slightly outside shoulders',
    peakLabel: 'Lower chest between hands, elbows at 45°',
    breathing: 'Inhale lowering · Exhale pushing floor away',
    tempoHint: '2s down · 1s hover · 1s drive up',
    mistakes: ['Sagging hips below shoulder line', 'Flaring elbows straight sideways'],
    regression: 'Elevate hands on a bench/counter or drop gently to knees.',
  },
  'ex-pullup': {
    archetype: 'pullup',
    startLabel: 'Dead hang with hollow core and packed shoulders',
    peakLabel: 'Pull sternum upward until chin clears bar',
    breathing: 'Exhale pulling up · Inhale descending slow',
    tempoHint: '1s pull · 1s hold · 3s lower',
    mistakes: ['Swinging legs or kipping upward', 'Half-reps skipping the bottom hang'],
    regression: 'Use band-assisted pull-ups or slow 5-second negative lowers.',
  },
  'ex-weighted-dip': {
    archetype: 'dip',
    startLabel: 'Locked top support, shoulders depressed away from ears',
    peakLabel: 'Slight forward lean, shoulders just below elbows',
    breathing: 'Inhale lowering · Exhale pressing locked out',
    tempoHint: '2s lower · 1s pause · 1s press',
    mistakes: ['Shrugging shoulders up at the bottom', 'Dropping too fast into shoulder stretch'],
    regression: 'Perform bodyweight dips with feet lightly supported on floor.',
  },
  'ex-inverted-row': {
    archetype: 'row',
    startLabel: 'Body straight under low bar, heels planted',
    peakLabel: 'Pull chest right up to the bar',
    breathing: 'Exhale pulling up · Inhale extending slow',
    tempoHint: '1s row · 1s squeeze · 2s lower',
    mistakes: ['Sagging hips downward during the pull', 'Craning neck toward the bar'],
    regression: 'Raise the bar height or bend knees to reduce bodyweight load.',
  },
  'ex-bulgarian-split': {
    archetype: 'split_squat',
    startLabel: 'Rear foot elevated, tall balanced split stance',
    peakLabel: 'Sink front thigh parallel with stable knee',
    breathing: 'Inhale down · Exhale driving through front heel',
    tempoHint: '3s descend · 1s pause · 1s drive',
    mistakes: ['Over-striding too far back', 'Collapsing front knee inward'],
    regression: 'Perform standard flat-ground reverse lunges for balance.',
  },
  'ex-lsit': {
    archetype: 'lsit',
    startLabel: 'Hands planted, lock elbows, depress shoulders hard',
    peakLabel: 'Lift extended legs straight parallel to floor',
    breathing: 'Short steady nasal breaths with braced abs',
    tempoHint: 'Continuous isometric hold (quality > time)',
    mistakes: ['Bending elbows under fatigue', 'Letting shoulders shrug to ears'],
    regression: 'Start with a Tuck L-Sit or single-leg lift alternating sides.',
  },
  'ex-pike-pushup': {
    archetype: 'pushup',
    startLabel: 'Inverted V shape with hips stacked high',
    peakLabel: 'Lower head forward of hands into tripod shape',
    breathing: 'Inhale down forward · Exhale pushing hips back',
    tempoHint: '2s lower · 1s pause · 1s press',
    mistakes: ['Dropping head straight between hands', 'Bending knees into a flat push-up'],
    regression: 'Elevate feet slightly lower or widen stance for easier angle.',
  },
  'ex-hollow-hold': {
    archetype: 'hollow_hold',
    startLabel: 'Lie flat, press lower back firmly into mat',
    peakLabel: 'Lift shoulder blades & legs into shallow dish',
    breathing: 'Smooth shallow breaths keeping ribs knitted down',
    tempoHint: 'Continuous tension hold (stop if back arches)',
    mistakes: ['Arching lower back off the floor', 'Holding breath completely rigid'],
    regression: 'Tuck knees toward chest or keep arms extended by hips.',
  },
  'ex-plank-shoulder-tap': {
    archetype: 'plank',
    startLabel: 'High plank, feet slightly wider for base',
    peakLabel: 'Slowly tap opposite shoulder with zero hip sway',
    breathing: 'Exhale on each tap · Keep core quietly braced',
    tempoHint: '1s hold per tap, zero rushing',
    mistakes: ['Twisting pelvis left and right', 'Bouncing hands off the floor'],
    regression: 'Perform from knees or widen foot stance even further.',
  },
  'ex-surya-namaskar': {
    archetype: 'surya_flow',
    startLabel: 'Mountain pose with grounded feet & lifted spine',
    peakLabel: 'Fluid wave through Fold, Plank, Up-Dog, Down-Dog',
    breathing: '1 movement = 1 deep nasal breath',
    tempoHint: 'Rhythmic calm cadence (never rush transitions)',
    mistakes: ['Collapsing shoulders inside Chaturanga', 'Holding breath during folds'],
    regression: 'Lower knees to mat before Chaturanga for safe shoulder control.',
  },
  'ex-downward-dog': {
    archetype: 'downward_dog',
    startLabel: 'Tabletop hands spread wide, tuck toes under',
    peakLabel: 'Lift sit-bones skyward into long inverted V',
    breathing: 'Long steady inhales & exhales expanding back ribs',
    tempoHint: 'Hold 5–8 quiet nasal breaths',
    mistakes: ['Rounding spine to force heels down', 'Locking shoulders tightly toward neck'],
    regression: 'Bend knees generously to prioritize a completely flat spine.',
  },
  'ex-warrior-two': {
    archetype: 'warrior_two',
    startLabel: 'Wide stance, front toes forward, back foot at 90°',
    peakLabel: 'Bend front knee over ankle, gaze over fingertips',
    breathing: 'Steady diaphragmatic breaths softening the jaw',
    tempoHint: 'Hold 30–60s evenly per side',
    mistakes: ['Leaning torso forward over front thigh', 'Letting front knee roll inward'],
    regression: 'Shorten your stance slightly for comfortable hip depth.',
  },
  'ex-pigeon-pose': {
    archetype: 'pigeon_pose',
    startLabel: 'Front shin angled on mat, back leg straight behind',
    peakLabel: 'Square hips & fold softly over front shin',
    breathing: 'Longer exhales than inhales to signal release',
    tempoHint: 'Hold 45–90s smoothly per side',
    mistakes: ['Pushing through sharp front-knee pain', 'Collapsing weight onto one hip'],
    regression: 'Switch to Figure-4 Reclined Pigeon on your back to protect knees.',
  },
  'ex-childs-pose': {
    archetype: 'childs_pose',
    startLabel: 'Kneel gently with knees wide, big toes touching',
    peakLabel: 'Sink hips to heels, stretch arms long, rest brow',
    breathing: 'Expand lower back ribs softly on every inhale',
    tempoHint: 'Restorative calm hold (5–10 breaths)',
    mistakes: ['Tensing neck or hunching shoulders', 'Forcing hips down if ankles ache'],
    regression: 'Slide a pillow or folded blanket between calves and thighs.',
  },
  'ex-box-breathing': {
    archetype: 'breathing',
    startLabel: 'Sit or lie comfortably with relaxed shoulders',
    peakLabel: 'Inhale 4s · Hold 4s · Exhale 4s · Hold 4s',
    breathing: 'Effortless nasal airflow with silent pauses',
    tempoHint: '4–4–4–4 steady square cadence',
    mistakes: ['Gasping on inhale or forcing chest up', 'Straining during empty breath hold'],
    regression: 'Use gentle 3–3–3–3 cadence if 4 seconds feels tight.',
  },
  'ex-bridge-pose': {
    archetype: 'bridge_pose',
    startLabel: 'Supine with knees bent, feet grounded hip-width',
    peakLabel: 'Drive heels to lift hips smoothly, open collarbone',
    breathing: 'Slow deep belly breaths while holding high',
    tempoHint: '2s lift · Pause 30–45s · Roll down slow',
    mistakes: ['Letting knees splay wide apart', 'Turning neck sideways while loaded'],
    regression: 'Place a yoga block beneath sacrum for Supported Bridge.',
  },
  'ex-worlds-greatest': {
    archetype: 'lunge_twist',
    startLabel: 'Long athletic lunge with back leg strong & straight',
    peakLabel: 'Drop inside elbow low, then rotate chest skyward',
    breathing: 'Exhale reaching elbow down · Inhale opening twist',
    tempoHint: '2s hold at bottom · 2s hold at open twist',
    mistakes: ['Twisting only arm instead of upper back', 'Letting back knee sag limp'],
    regression: 'Rest back knee gently on the mat during the thoracic twist.',
  },
  'ex-cat-cow': {
    archetype: 'cat_cow',
    startLabel: 'Tabletop with wrists beneath shoulders, knees under hips',
    peakLabel: 'Alternate smooth spinal arch & rounded wave',
    breathing: 'Inhale arch (Cow) · Exhale round up (Cat)',
    tempoHint: 'Move segmentally, 1 vertebra at a time',
    mistakes: ['Dropping only lower back without chest', 'Snapping head back aggressively'],
    regression: 'Shorten spinal range to what feels smooth and pain-free.',
  },
  'ex-hip-9090': {
    archetype: 'hip_9090',
    startLabel: 'Sit tall with both knees bent comfortably at 90°',
    peakLabel: 'Sweep knees smoothly side-to-side with tall chest',
    breathing: 'Exhale through the rotation transition',
    tempoHint: 'Slow controlled transitions, 2s pause each side',
    mistakes: ['Slumping spine backwards while rotating', 'Flopping knees down with momentum'],
    regression: 'Place hands behind you on the floor for easy torso support.',
  },
  'ex-jump-rope': {
    archetype: 'jump_rope',
    startLabel: 'Tall posture, elbows tucked loosely near ribs',
    peakLabel: 'Quick low hops off balls of feet, relaxed wrists',
    breathing: 'Rhythmic relaxed breaths through nose/mouth',
    tempoHint: 'Stay light & springy (1–2 inches off floor)',
    mistakes: ['Jumping overly high with stiff knees', 'Swinging entire arms instead of wrists'],
    regression: 'Perform shadow hops without rope or low-impact marching steps.',
  },
  'ex-mountain-climber': {
    archetype: 'mountain_climber',
    startLabel: 'Strong high plank, wrists stacked under shoulders',
    peakLabel: 'Drive knees swiftly toward chest, flat pelvis',
    breathing: 'Sharp steady exhales matched to knee tempo',
    tempoHint: 'Consistent controlled pace (zero bouncing)',
    mistakes: ['Piking hips skyward into a triangle', 'Shifting body weight far behind wrists'],
    regression: 'Slow the tempo down to deliberate step-ins.',
  },
  'ex-zone2-run': {
    archetype: 'run',
    startLabel: 'Tall relaxed posture, light forward ankle lean',
    peakLabel: 'Easy conversational cadence, soft mid-foot strike',
    breathing: 'Full sentences possible without gasping',
    tempoHint: 'Steady aerobic heart rate (Zone 2)',
    mistakes: ['Running too fast into anaerobic threshold', 'Over-striding with heavy heel impact'],
    regression: 'Alternate brisk incline walk (3 min) + easy jog (1 min).',
  },
};

export function getExerciseGuide(exerciseId: string): ExerciseVisualGuide {
  return EXERCISE_GUIDES[exerciseId] ?? DEFAULT_GUIDE;
}
