import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { DiagramArchetype } from '../data/exerciseGuides';

interface ExerciseVisualDiagramProps {
  archetype: DiagramArchetype;
  startLabel: string;
  peakLabel: string;
}

interface PoseSpec {
  head: [number, number];
  shoulder: [number, number];
  elbow: [number, number];
  hand: [number, number];
  hip: [number, number];
  knee: [number, number];
  foot: [number, number];
  // Optional secondary limb for split/warrior/plank clarity
  elbow2?: [number, number];
  hand2?: [number, number];
  knee2?: [number, number];
  foot2?: [number, number];
  // Highlighted muscle dot
  muscleDot: [number, number];
  // Optional equipment / ground reference
  prop?: 'barbell' | 'bench' | 'bar_high' | 'mat' | 'rope' | 'block';
  propY?: number;
  arrowPath?: string;
}

const POSES: Record<DiagramArchetype, { start: PoseSpec; peak: PoseSpec }> = {
  bench_press: {
    start: {
      head: [66, 118],
      shoulder: [84, 120],
      elbow: [86, 86],
      hand: [86, 52],
      hip: [134, 124],
      knee: [168, 122],
      foot: [176, 152],
      muscleDot: [88, 114],
      prop: 'bench',
      arrowPath: 'M 102 58 L 102 104',
    },
    peak: {
      head: [66, 118],
      shoulder: [84, 120],
      elbow: [78, 134],
      hand: [88, 102],
      hip: [134, 124],
      knee: [168, 122],
      foot: [176, 152],
      muscleDot: [92, 112],
      prop: 'bench',
      arrowPath: 'M 102 104 L 102 58',
    },
  },
  squat: {
    start: {
      head: [120, 42],
      shoulder: [120, 62],
      elbow: [108, 78],
      hand: [126, 68],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 156],
      muscleDot: [122, 116],
      prop: 'mat',
      arrowPath: 'M 152 72 L 152 126',
    },
    peak: {
      head: [110, 74],
      shoulder: [114, 92],
      elbow: [104, 108],
      hand: [124, 96],
      hip: [94, 128],
      knee: [136, 126],
      foot: [122, 156],
      muscleDot: [115, 128],
      prop: 'mat',
      arrowPath: 'M 152 126 L 152 72',
    },
  },
  hinge: {
    start: {
      head: [120, 42],
      shoulder: [120, 62],
      elbow: [122, 86],
      hand: [126, 110],
      hip: [118, 100],
      knee: [122, 128],
      foot: [122, 156],
      muscleDot: [114, 118],
      prop: 'mat',
      arrowPath: 'M 104 94 Q 78 96 76 116',
    },
    peak: {
      head: [148, 86],
      shoulder: [132, 92],
      elbow: [132, 114],
      hand: [130, 136],
      hip: [86, 102],
      knee: [116, 128],
      foot: [120, 156],
      muscleDot: [102, 118],
      prop: 'mat',
      arrowPath: 'M 76 116 Q 78 96 104 94',
    },
  },
  row: {
    start: {
      head: [152, 74],
      shoulder: [136, 82],
      elbow: [136, 106],
      hand: [136, 130],
      hip: [90, 94],
      knee: [108, 126],
      foot: [114, 156],
      muscleDot: [120, 84],
      prop: 'mat',
      arrowPath: 'M 156 126 L 146 88',
    },
    peak: {
      head: [152, 74],
      shoulder: [136, 82],
      elbow: [112, 74],
      hand: [118, 98],
      hip: [90, 94],
      knee: [108, 126],
      foot: [114, 156],
      muscleDot: [118, 84],
      prop: 'mat',
      arrowPath: 'M 146 88 L 156 126',
    },
  },
  overhead_press: {
    start: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [132, 82],
      hand: [124, 62],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 156],
      muscleDot: [122, 66],
      prop: 'mat',
      arrowPath: 'M 146 62 L 146 28',
    },
    peak: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [122, 42],
      hand: [122, 22],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 156],
      muscleDot: [122, 56],
      prop: 'mat',
      arrowPath: 'M 146 28 L 146 62',
    },
  },
  lateral_raise: {
    start: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [112, 86],
      hand: [112, 108],
      elbow2: [128, 86],
      hand2: [128, 108],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 156],
      muscleDot: [110, 66],
      prop: 'mat',
      arrowPath: 'M 86 104 Q 70 84 68 68',
    },
    peak: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [90, 66],
      hand: [68, 66],
      elbow2: [150, 66],
      hand2: [172, 66],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 156],
      muscleDot: [106, 65],
      prop: 'mat',
      arrowPath: 'M 154 104 Q 170 84 172 68',
    },
  },
  pullup: {
    start: {
      head: [120, 68],
      shoulder: [120, 86],
      elbow: [112, 60],
      hand: [112, 34],
      elbow2: [128, 60],
      hand2: [128, 34],
      hip: [120, 120],
      knee: [122, 138],
      foot: [120, 154],
      muscleDot: [120, 96],
      prop: 'bar_high',
      arrowPath: 'M 156 104 L 156 54',
    },
    peak: {
      head: [120, 36],
      shoulder: [120, 56],
      elbow: [98, 70],
      hand: [112, 34],
      elbow2: [142, 70],
      hand2: [128, 34],
      hip: [120, 96],
      knee: [122, 118],
      foot: [120, 138],
      muscleDot: [120, 68],
      prop: 'bar_high',
      arrowPath: 'M 156 54 L 156 104',
    },
  },
  pushup: {
    start: {
      head: [170, 94],
      shoulder: [152, 102],
      elbow: [152, 126],
      hand: [152, 152],
      hip: [106, 120],
      knee: [78, 136],
      foot: [52, 152],
      muscleDot: [142, 108],
      prop: 'mat',
      arrowPath: 'M 184 96 L 184 132',
    },
    peak: {
      head: [174, 126],
      shoulder: [154, 132],
      elbow: [138, 128],
      hand: [152, 152],
      hip: [106, 138],
      knee: [78, 146],
      foot: [52, 152],
      muscleDot: [144, 134],
      prop: 'mat',
      arrowPath: 'M 184 132 L 184 96',
    },
  },
  dip: {
    start: {
      head: [120, 48],
      shoulder: [120, 68],
      elbow: [116, 94],
      hand: [116, 116],
      hip: [116, 106],
      knee: [126, 130],
      foot: [116, 148],
      muscleDot: [122, 82],
      prop: 'bar_high',
      propY: 116,
      arrowPath: 'M 152 64 L 152 104',
    },
    peak: {
      head: [128, 82],
      shoulder: [124, 102],
      elbow: [100, 92],
      hand: [116, 116],
      hip: [112, 132],
      knee: [128, 146],
      foot: [114, 154],
      muscleDot: [120, 104],
      prop: 'bar_high',
      propY: 116,
      arrowPath: 'M 152 104 L 152 64',
    },
  },
  lsit: {
    start: {
      head: [108, 62],
      shoulder: [108, 82],
      elbow: [108, 108],
      hand: [108, 134],
      hip: [106, 120],
      knee: [128, 124],
      foot: [126, 144],
      muscleDot: [112, 108],
      prop: 'mat',
      arrowPath: 'M 150 138 L 154 108',
    },
    peak: {
      head: [106, 58],
      shoulder: [106, 78],
      elbow: [106, 106],
      hand: [106, 134],
      hip: [104, 116],
      knee: [138, 116],
      foot: [172, 116],
      muscleDot: [118, 114],
      prop: 'mat',
      arrowPath: 'M 140 100 L 166 100',
    },
  },
  hollow_hold: {
    start: {
      head: [66, 142],
      shoulder: [84, 146],
      elbow: [66, 142],
      hand: [48, 144],
      hip: [122, 148],
      knee: [152, 146],
      foot: [182, 146],
      muscleDot: [116, 146],
      prop: 'mat',
    },
    peak: {
      head: [68, 122],
      shoulder: [86, 138],
      elbow: [64, 124],
      hand: [44, 110],
      hip: [122, 148],
      knee: [152, 138],
      foot: [184, 122],
      muscleDot: [118, 142],
      prop: 'mat',
      arrowPath: 'M 164 114 L 180 106',
    },
  },
  plank: {
    start: {
      head: [172, 94],
      shoulder: [154, 102],
      elbow: [154, 128],
      hand: [154, 152],
      hip: [108, 118],
      knee: [80, 134],
      foot: [52, 152],
      muscleDot: [116, 114],
      prop: 'mat',
    },
    peak: {
      head: [172, 94],
      shoulder: [154, 102],
      elbow: [154, 128],
      hand: [154, 152],
      elbow2: [164, 112],
      hand2: [150, 96],
      hip: [108, 118],
      knee: [80, 134],
      foot: [52, 152],
      muscleDot: [116, 114],
      prop: 'mat',
      arrowPath: 'M 168 124 Q 178 106 160 94',
    },
  },
  leg_press: {
    start: {
      head: [62, 112],
      shoulder: [76, 122],
      elbow: [90, 126],
      hand: [104, 126],
      hip: [116, 134],
      knee: [144, 96],
      foot: [168, 74],
      muscleDot: [134, 106],
      prop: 'bench',
      arrowPath: 'M 152 62 L 178 46',
    },
    peak: {
      head: [62, 112],
      shoulder: [76, 122],
      elbow: [90, 126],
      hand: [104, 126],
      hip: [116, 134],
      knee: [128, 104],
      foot: [146, 86],
      muscleDot: [124, 114],
      prop: 'bench',
      arrowPath: 'M 178 46 L 152 62',
    },
  },
  leg_curl: {
    start: {
      head: [82, 74],
      shoulder: [84, 92],
      elbow: [98, 102],
      hand: [114, 102],
      hip: [86, 124],
      knee: [124, 124],
      foot: [162, 124],
      muscleDot: [122, 128],
      prop: 'bench',
      arrowPath: 'M 164 134 Q 154 152 134 154',
    },
    peak: {
      head: [82, 74],
      shoulder: [84, 92],
      elbow: [98, 102],
      hand: [114, 102],
      hip: [86, 124],
      knee: [124, 124],
      foot: [108, 154],
      muscleDot: [114, 138],
      prop: 'bench',
    },
  },
  split_squat: {
    start: {
      head: [124, 46],
      shoulder: [122, 66],
      elbow: [114, 86],
      hand: [116, 104],
      hip: [120, 104],
      knee: [132, 130],
      foot: [134, 156],
      knee2: [96, 126],
      foot2: [70, 120],
      muscleDot: [128, 120],
      prop: 'block',
      arrowPath: 'M 162 76 L 162 122',
    },
    peak: {
      head: [128, 74],
      shoulder: [124, 94],
      elbow: [116, 114],
      hand: [118, 128],
      hip: [116, 128],
      knee: [148, 126],
      foot: [144, 156],
      knee2: [92, 148],
      foot2: [70, 120],
      muscleDot: [134, 128],
      prop: 'block',
      arrowPath: 'M 162 122 L 162 76',
    },
  },
  surya_flow: {
    start: {
      head: [120, 42],
      shoulder: [120, 62],
      elbow: [122, 42],
      hand: [126, 22],
      hip: [120, 100],
      knee: [120, 128],
      foot: [120, 156],
      muscleDot: [120, 82],
      prop: 'mat',
      arrowPath: 'M 148 34 Q 170 64 156 96',
    },
    peak: {
      head: [144, 122],
      shoulder: [152, 110],
      elbow: [164, 130],
      hand: [176, 152],
      hip: [116, 70],
      knee: [92, 114],
      foot: [68, 152],
      muscleDot: [120, 86],
      prop: 'mat',
    },
  },
  downward_dog: {
    start: {
      head: [158, 104],
      shoulder: [142, 112],
      elbow: [144, 132],
      hand: [146, 152],
      hip: [98, 112],
      knee: [98, 134],
      foot: [98, 152],
      muscleDot: [118, 112],
      prop: 'mat',
      arrowPath: 'M 98 104 L 116 74',
    },
    peak: {
      head: [146, 118],
      shoulder: [142, 104],
      elbow: [160, 128],
      hand: [178, 152],
      hip: [118, 66],
      knee: [92, 110],
      foot: [68, 152],
      muscleDot: [104, 92],
      prop: 'mat',
    },
  },
  warrior_two: {
    start: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [96, 66],
      hand: [72, 66],
      elbow2: [144, 66],
      hand2: [168, 66],
      hip: [120, 102],
      knee: [140, 128],
      foot: [154, 156],
      knee2: [102, 128],
      foot2: [88, 156],
      muscleDot: [134, 118],
      prop: 'mat',
    },
    peak: {
      head: [120, 56],
      shoulder: [120, 76],
      elbow: [92, 76],
      hand: [64, 76],
      elbow2: [148, 76],
      hand2: [176, 76],
      hip: [120, 112],
      knee: [156, 118],
      foot: [158, 156],
      knee2: [94, 134],
      foot2: [70, 156],
      muscleDot: [140, 116],
      prop: 'mat',
    },
  },
  pigeon_pose: {
    start: {
      head: [136, 78],
      shoulder: [132, 98],
      elbow: [138, 124],
      hand: [142, 148],
      hip: [112, 138],
      knee: [144, 148],
      foot: [128, 152],
      knee2: [84, 148],
      foot2: [52, 150],
      muscleDot: [118, 138],
      prop: 'mat',
    },
    peak: {
      head: [170, 134],
      shoulder: [150, 130],
      elbow: [168, 144],
      hand: [184, 152],
      hip: [112, 138],
      knee: [144, 148],
      foot: [128, 152],
      knee2: [84, 148],
      foot2: [52, 150],
      muscleDot: [118, 138],
      prop: 'mat',
    },
  },
  childs_pose: {
    start: {
      head: [148, 102],
      shoulder: [134, 110],
      elbow: [134, 132],
      hand: [134, 152],
      hip: [94, 112],
      knee: [94, 138],
      foot: [78, 152],
      muscleDot: [108, 112],
      prop: 'mat',
    },
    peak: {
      head: [142, 140],
      shoulder: [128, 134],
      elbow: [156, 146],
      hand: [184, 152],
      hip: [82, 138],
      knee: [94, 150],
      foot: [64, 152],
      muscleDot: [104, 136],
      prop: 'mat',
    },
  },
  breathing: {
    start: {
      head: [120, 62],
      shoulder: [120, 82],
      elbow: [102, 104],
      hand: [94, 126],
      elbow2: [138, 104],
      hand2: [146, 126],
      hip: [120, 128],
      knee: [96, 144],
      foot: [116, 150],
      knee2: [144, 144],
      foot2: [124, 150],
      muscleDot: [120, 104],
      prop: 'mat',
    },
    peak: {
      head: [120, 58],
      shoulder: [120, 78],
      elbow: [100, 100],
      hand: [94, 126],
      elbow2: [140, 100],
      hand2: [146, 126],
      hip: [120, 128],
      knee: [96, 144],
      foot: [116, 150],
      knee2: [144, 144],
      foot2: [124, 150],
      muscleDot: [120, 98],
      prop: 'mat',
      arrowPath: 'M 94 78 Q 120 44 146 78',
    },
  },
  bridge_pose: {
    start: {
      head: [66, 142],
      shoulder: [84, 146],
      elbow: [104, 150],
      hand: [126, 152],
      hip: [118, 148],
      knee: [148, 122],
      foot: [158, 152],
      muscleDot: [122, 142],
      prop: 'mat',
      arrowPath: 'M 118 136 L 118 106',
    },
    peak: {
      head: [66, 142],
      shoulder: [84, 144],
      elbow: [108, 148],
      hand: [132, 152],
      hip: [120, 108],
      knee: [150, 110],
      foot: [158, 152],
      muscleDot: [124, 110],
      prop: 'mat',
    },
  },
  cat_cow: {
    start: {
      head: [164, 96],
      shoulder: [146, 110],
      elbow: [146, 132],
      hand: [146, 152],
      hip: [94, 108],
      knee: [94, 132],
      foot: [74, 152],
      muscleDot: [120, 118],
      prop: 'mat',
    },
    peak: {
      head: [158, 118],
      shoulder: [146, 100],
      elbow: [146, 126],
      hand: [146, 152],
      hip: [94, 102],
      knee: [94, 132],
      foot: [74, 152],
      muscleDot: [120, 86],
      prop: 'mat',
      arrowPath: 'M 120 116 L 120 82',
    },
  },
  lunge_twist: {
    start: {
      head: [156, 86],
      shoulder: [142, 98],
      elbow: [142, 124],
      hand: [144, 148],
      hip: [108, 116],
      knee: [140, 124],
      foot: [138, 152],
      knee2: [78, 136],
      foot2: [52, 152],
      muscleDot: [134, 106],
      prop: 'mat',
    },
    peak: {
      head: [150, 82],
      shoulder: [138, 96],
      elbow: [142, 68],
      hand: [144, 42],
      elbow2: [146, 126],
      hand2: [146, 152],
      hip: [108, 116],
      knee: [140, 124],
      foot: [138, 152],
      knee2: [78, 136],
      foot2: [52, 152],
      muscleDot: [136, 94],
      prop: 'mat',
      arrowPath: 'M 164 102 Q 174 68 152 44',
    },
  },
  hip_9090: {
    start: {
      head: [118, 66],
      shoulder: [118, 86],
      elbow: [104, 106],
      hand: [104, 126],
      hip: [118, 128],
      knee: [152, 138],
      foot: [146, 152],
      knee2: [84, 138],
      foot2: [68, 152],
      muscleDot: [118, 130],
      prop: 'mat',
    },
    peak: {
      head: [122, 66],
      shoulder: [122, 86],
      elbow: [136, 106],
      hand: [136, 126],
      hip: [122, 128],
      knee: [156, 126],
      foot: [176, 146],
      knee2: [90, 140],
      foot2: [106, 152],
      muscleDot: [122, 130],
      prop: 'mat',
      arrowPath: 'M 94 114 Q 120 98 148 114',
    },
  },
  jump_rope: {
    start: {
      head: [120, 44],
      shoulder: [120, 64],
      elbow: [106, 84],
      hand: [94, 92],
      elbow2: [134, 84],
      hand2: [146, 92],
      hip: [120, 102],
      knee: [120, 130],
      foot: [120, 154],
      muscleDot: [120, 142],
      prop: 'rope',
    },
    peak: {
      head: [120, 30],
      shoulder: [120, 50],
      elbow: [106, 70],
      hand: [94, 78],
      elbow2: [134, 70],
      hand2: [146, 78],
      hip: [120, 88],
      knee: [120, 114],
      foot: [120, 138],
      muscleDot: [120, 126],
      prop: 'rope',
      arrowPath: 'M 164 134 L 164 102',
    },
  },
  mountain_climber: {
    start: {
      head: [172, 96],
      shoulder: [154, 104],
      elbow: [154, 128],
      hand: [154, 152],
      hip: [108, 118],
      knee: [80, 136],
      foot: [52, 152],
      muscleDot: [118, 120],
      prop: 'mat',
    },
    peak: {
      head: [172, 96],
      shoulder: [154, 104],
      elbow: [154, 128],
      hand: [154, 152],
      hip: [108, 118],
      knee: [134, 132],
      foot: [116, 150],
      knee2: [80, 136],
      foot2: [52, 152],
      muscleDot: [122, 122],
      prop: 'mat',
      arrowPath: 'M 86 142 L 128 134',
    },
  },
  run: {
    start: {
      head: [126, 42],
      shoulder: [122, 62],
      elbow: [108, 80],
      hand: [122, 92],
      elbow2: [136, 80],
      hand2: [148, 72],
      hip: [116, 100],
      knee: [136, 126],
      foot: [122, 152],
      knee2: [98, 128],
      foot2: [78, 150],
      muscleDot: [124, 122],
      prop: 'mat',
    },
    peak: {
      head: [128, 38],
      shoulder: [124, 58],
      elbow: [138, 78],
      hand: [150, 68],
      elbow2: [108, 78],
      hand2: [96, 88],
      hip: [118, 96],
      knee: [144, 114],
      foot: [138, 142],
      knee2: [96, 126],
      foot2: [72, 142],
      muscleDot: [126, 116],
      prop: 'mat',
      arrowPath: 'M 158 58 L 182 58',
    },
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: [number, number], b: [number, number], t: number): [number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

export function ExerciseVisualDiagram({
  archetype,
  startLabel,
  peakLabel,
}: ExerciseVisualDiagramProps) {
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState<number>(0); // 0 = start, 1 = peak

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let startTs = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      // Smooth sine wave oscillating every ~3.2s
      const val = (Math.sin(elapsed * 2.0 - Math.PI / 2) + 1) / 2;
      setPhase(val);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const spec = POSES[archetype];
  const s = spec.start;
  const p = spec.peak;

  const head = lerpPt(s.head, p.head, phase);
  const shoulder = lerpPt(s.shoulder, p.shoulder, phase);
  const elbow = lerpPt(s.elbow, p.elbow, phase);
  const hand = lerpPt(s.hand, p.hand, phase);
  const hip = lerpPt(s.hip, p.hip, phase);
  const knee = lerpPt(s.knee, p.knee, phase);
  const foot = lerpPt(s.foot, p.foot, phase);
  const muscle = lerpPt(s.muscleDot, p.muscleDot, phase);

  const hasArm2 = s.elbow2 && s.hand2 && p.elbow2 && p.hand2;
  const elbow2 = hasArm2 ? lerpPt(s.elbow2!, p.elbow2!, phase) : null;
  const hand2 = hasArm2 ? lerpPt(s.hand2!, p.hand2!, phase) : null;

  const hasLeg2 = s.knee2 && s.foot2 && p.knee2 && p.foot2;
  const knee2 = hasLeg2 ? lerpPt(s.knee2!, p.knee2!, phase) : null;
  const foot2 = hasLeg2 ? lerpPt(s.foot2!, p.foot2!, phase) : null;

  const isNearPeak = phase >= 0.5;
  const arrowPath = isNearPeak ? p.arrowPath ?? s.arrowPath : s.arrowPath ?? p.arrowPath;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-4 space-y-3">
      {/* Studio Grid SVG */}
      <div className="relative rounded-xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
        <svg
          viewBox="0 0 240 176"
          className="w-full h-48 sm:h-52"
          aria-label="Animated exercise movement guide"
        >
          <defs>
            <pattern id="studio-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="var(--border)"
                strokeWidth="0.6"
                opacity="0.55"
              />
            </pattern>
          </defs>
          <rect width="240" height="176" fill="url(#studio-grid)" />

          {/* Floor reference */}
          <line
            x1="20"
            y1="156"
            x2="220"
            y2="156"
            stroke="var(--border-strong)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Equipment / Props */}
          {s.prop === 'bench' && (
            <g>
              <line x1="60" y1="130" x2="148" y2="130" stroke="var(--ink-muted)" strokeWidth="5" strokeLinecap="round" />
              <line x1="78" y1="130" x2="78" y2="156" stroke="var(--ink-muted)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="132" y1="130" x2="132" y2="156" stroke="var(--ink-muted)" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          )}
          {s.prop === 'bar_high' && (
            <line
              x1="68"
              y1={s.propY ?? 34}
              x2="172"
              y2={s.propY ?? 34}
              stroke="var(--ink-muted)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}
          {s.prop === 'block' && (
            <rect x="52" y="122" width="32" height="34" rx="4" fill="var(--surface-subtle)" stroke="var(--ink-muted)" strokeWidth="2" />
          )}
          {s.prop === 'rope' && (
            <path
              d={`M ${hand[0]} ${hand[1]} Q 120 ${isNearPeak ? 168 : 16} ${hand2 ? hand2[0] : 146} ${hand2 ? hand2[1] : 90}`}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeDasharray="4 3"
              opacity="0.7"
            />
          )}

          {/* Directional Motion Guide */}
          {arrowPath && (
            <path
              d={arrowPath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
              opacity="0.8"
            />
          )}

          {/* Active Muscle Pulse Halo */}
          <circle cx={muscle[0]} cy={muscle[1]} r={11 + phase * 3} fill="var(--accent)" opacity="0.16" />
          <circle cx={muscle[0]} cy={muscle[1]} r="4.5" fill="var(--accent)" />

          {/* Secondary limbs (behind) */}
          {knee2 && foot2 && (
            <g stroke="var(--ink-muted)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <polyline points={`${hip[0]},${hip[1]} ${knee2[0]},${knee2[1]} ${foot2[0]},${foot2[1]}`} />
            </g>
          )}
          {elbow2 && hand2 && (
            <g stroke="var(--ink-muted)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <polyline points={`${shoulder[0]},${shoulder[1]} ${elbow2[0]},${elbow2[1]} ${hand2[0]},${hand2[1]}`} />
            </g>
          )}

          {/* Primary Silhouette Figure */}
          <g stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {/* Torso */}
            <line x1={shoulder[0]} y1={shoulder[1]} x2={hip[0]} y2={hip[1]} />
            {/* Leg */}
            <polyline points={`${hip[0]},${hip[1]} ${knee[0]},${knee[1]} ${foot[0]},${foot[1]}`} />
            {/* Arm */}
            <polyline points={`${shoulder[0]},${shoulder[1]} ${elbow[0]},${elbow[1]} ${hand[0]},${hand[1]}`} />
          </g>

          {/* Joint Accent Nodes */}
          {[shoulder, hip, knee].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.6" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.5" />
          ))}

          {/* Head */}
          <circle cx={head[0]} cy={head[1]} r="10.5" fill="var(--ink)" />
        </svg>

        {/* Live Phase Badge */}
        <div className="absolute top-2.5 left-2.5 rounded-full bg-[var(--surface)]/90 border border-[var(--border)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
          {isNearPeak ? 'Peak / Hold' : 'Start Position'}
        </div>

        {/* Play/Pause Button */}
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
          className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer transition"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
        </button>
      </div>

      {/* Phase Toggle Pills */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setPhase(0);
          }}
          className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
            !isNearPeak
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/60'
              : 'border-[var(--border)] bg-[var(--surface)]'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--accent)]">
            1 · Start
          </div>
          <div className="text-[11px] font-medium text-[var(--ink-secondary)] mt-0.5 line-clamp-2">
            {startLabel}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setPhase(1);
          }}
          className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
            isNearPeak
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/60'
              : 'border-[var(--border)] bg-[var(--surface)]'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--accent)]">
            2 · Peak
          </div>
          <div className="text-[11px] font-medium text-[var(--ink-secondary)] mt-0.5 line-clamp-2">
            {peakLabel}
          </div>
        </button>
      </div>
    </div>
  );
}
