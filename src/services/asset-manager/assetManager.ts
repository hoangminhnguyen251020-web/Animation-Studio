import type {
  ActionDef,
  AssetRecord,
  CharacterProfile,
  ExpressionDef,
  PoseDef,
} from '@/src/types/studio';

// Runtime Object URL cache — strictly transient, never persisted as IDs
const objectUrlCache = new Map<string, string>();

export const AssetManager = {
  getAssetUrl(asset: AssetRecord | undefined): string | undefined {
    if (!asset) return undefined;
    if (asset.dataUrl) return asset.dataUrl;
    if (objectUrlCache.has(asset.id)) {
      return objectUrlCache.get(asset.id);
    }
    if (asset.blob) {
      const url = URL.createObjectURL(asset.blob);
      objectUrlCache.set(asset.id, url);
      return url;
    }
    return undefined;
  },

  revokeAssetUrl(assetId: string): void {
    const url = objectUrlCache.get(assetId);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrlCache.delete(assetId);
    }
  },

  clearCache(): void {
    objectUrlCache.forEach((url) => URL.revokeObjectURL(url));
    objectUrlCache.clear();
  },

  estimateCacheCount(): number {
    return objectUrlCache.size;
  },
};

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Built-in procedural SVG starter backgrounds & props so the library is immediately testable without external URLs
export function createBuiltInAssets(): AssetRecord[] {
  const now = Date.now();
  const makeBg = (
    id: string,
    name: string,
    category: string,
    tags: string[],
    svgContent: string,
  ): AssetRecord => ({
    id,
    name,
    kind: 'background',
    mimeType: 'image/svg+xml',
    size: svgContent.length,
    width: 1920,
    height: 1080,
    createdAt: now,
    tags,
    category,
    isBuiltIn: true,
    dataUrl: svgToDataUrl(svgContent),
  });

  const makeProp = (
    id: string,
    name: string,
    tags: string[],
    svgContent: string,
    width = 400,
    height = 400,
  ): AssetRecord => ({
    id,
    name,
    kind: 'prop',
    mimeType: 'image/svg+xml',
    size: svgContent.length,
    width,
    height,
    createdAt: now,
    tags,
    category: 'Đạo cụ cơ bản',
    isBuiltIn: true,
    metadata: { hasTransparency: true },
    dataUrl: svgToDataUrl(svgContent),
  });

  const makeSfx = (
    id: string,
    name: string,
    sfxPresetId: string,
    duration: number,
    tags: string[],
  ): AssetRecord => ({
    id,
    name,
    kind: 'audio',
    mimeType: 'audio/wav',
    size: 0,
    duration,
    createdAt: now,
    tags,
    category: 'Hiệu ứng âm thanh tổng hợp',
    isBuiltIn: true,
    metadata: { sfxPresetId },
  });

  return [
    makeBg(
      'bg-bedroom',
      'Phòng ngủ ấm áp',
      'Nội thất',
      ['phòng ngủ', 'phòng', 'nhà', 'giường', 'cửa sổ', 'bedroom', 'room'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2b3040"/>
            <stop offset="100%" stop-color="#1e2230"/>
          </linearGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#5c4033"/>
            <stop offset="100%" stop-color="#3a261d"/>
          </linearGradient>
        </defs>
        <rect width="1920" height="760" fill="url(#wall)"/>
        <rect y="760" width="1920" height="320" fill="url(#floor)"/>
        <rect y="750" width="1920" height="16" fill="#2a1d17"/>
        <rect x="180" y="130" width="420" height="320" rx="8" fill="#182236" stroke="#8c7a6b" stroke-width="14"/>
        <line x1="390" y1="130" x2="390" y2="450" stroke="#8c7a6b" stroke-width="10"/>
        <line x1="180" y1="290" x2="600" y2="290" stroke="#8c7a6b" stroke-width="10"/>
        <circle cx="480" cy="210" r="34" fill="#fde68a" opacity="0.85"/>
        <rect x="1150" y="540" width="600" height="230" rx="14" fill="#334155"/>
        <rect x="1150" y="500" width="90" height="270" rx="10" fill="#475569"/>
        <rect x="1260" y="510" width="140" height="70" rx="12" fill="#e2e8f0"/>
        <rect x="1250" y="575" width="490" height="140" rx="10" fill="#0284c7" opacity="0.75"/>
      </svg>`,
    ),
    makeBg(
      'bg-classroom',
      'Trường học / Lớp học',
      'Giáo dục',
      ['trường học', 'lớp học', 'bảng', 'trường', 'school', 'classroom'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <rect width="1920" height="740" fill="#e8e2d5"/>
        <rect y="740" width="1920" height="340" fill="#a17954"/>
        <rect x="460" y="130" width="1000" height="410" rx="10" fill="#14532d" stroke="#78350f" stroke-width="24"/>
        <text x="960" y="340" font-family="sans-serif" font-size="46" fill="#dcfce7" text-anchor="middle" opacity="0.8">BÀI HỌC HÔM NAY</text>
        <rect x="80" y="140" width="260" height="390" fill="#bae6fd" stroke="#78350f" stroke-width="12"/>
        <rect x="1580" y="140" width="260" height="390" fill="#bae6fd" stroke="#78350f" stroke-width="12"/>
      </svg>`,
    ),
    makeBg(
      'bg-forest',
      'Khu rừng cổ tích',
      'Thiên nhiên',
      ['khu rừng', 'rừng', 'cây', 'thiên nhiên', 'forest', 'woods'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id="skyf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f292e"/>
            <stop offset="100%" stop-color="#22543d"/>
          </linearGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#skyf)"/>
        <ellipse cx="960" cy="960" rx="1200" ry="260" fill="#1b4332"/>
        <rect x="180" y="240" width="75" height="600" fill="#3f2a1d"/>
        <circle cx="218" cy="230" r="190" fill="#2d6a4f"/>
        <rect x="520" y="300" width="60" height="520" fill="#3f2a1d"/>
        <circle cx="550" cy="280" r="160" fill="#40916c"/>
        <rect x="1420" y="220" width="85" height="640" fill="#3f2a1d"/>
        <circle cx="1460" cy="210" r="210" fill="#2d6a4f"/>
        <rect x="1690" y="310" width="65" height="520" fill="#3f2a1d"/>
        <circle cx="1720" cy="290" r="165" fill="#40916c"/>
        <path d="M 760 1080 Q 960 800 1060 720 Q 1120 800 1200 1080 Z" fill="#92714c" opacity="0.65"/>
      </svg>`,
    ),
    makeBg(
      'bg-city',
      'Thành phố hiện đại',
      'Đô thị',
      ['thành phố', 'đường phố', 'phố', 'nhà cao tầng', 'city', 'street'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id="skyc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
        </defs>
        <rect width="1920" height="780" fill="url(#skyc)"/>
        <rect x="80" y="210" width="240" height="570" fill="#1e293b"/>
        <rect x="360" y="120" width="280" height="660" fill="#0f172a"/>
        <rect x="700" y="280" width="220" height="500" fill="#1e293b"/>
        <rect x="980" y="160" width="310" height="620" fill="#172033"/>
        <rect x="1350" y="240" width="240" height="540" fill="#1e293b"/>
        <rect x="1630" y="180" width="220" height="600" fill="#0f172a"/>
        <rect y="780" width="1920" height="60" fill="#64748b"/>
        <rect y="840" width="1920" height="240" fill="#1e293b"/>
        <line x1="0" y1="960" x2="1920" y2="960" stroke="#facc15" stroke-width="10" stroke-dasharray="60 40"/>
      </svg>`,
    ),
    makeBg(
      'bg-beach',
      'Bãi biển nắng vàng',
      'Thiên nhiên',
      ['bãi biển', 'biển', 'cát', 'beach', 'sea'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id="skyb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0284c7"/>
            <stop offset="100%" stop-color="#7dd3fc"/>
          </linearGradient>
        </defs>
        <rect width="1920" height="540" fill="url(#skyb)"/>
        <circle cx="1550" cy="180" r="85" fill="#fef08a"/>
        <rect y="540" width="1920" height="220" fill="#0369a1"/>
        <path d="M 0 760 Q 480 730 960 760 T 1920 760 L 1920 1080 L 0 1080 Z" fill="#fde68a"/>
      </svg>`,
    ),
    makeBg(
      'bg-palace',
      'Cung điện hoàng gia',
      'Cổ tích',
      ['cung điện', 'lâu đài', 'hoàng cung', 'palace', 'castle'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <rect width="1920" height="780" fill="#311b47"/>
        <rect y="780" width="1920" height="300" fill="#7c2d12"/>
        <polygon points="960,780 620,1080 1300,1080" fill="#b91c1c"/>
        <rect x="200" y="100" width="110" height="680" fill="#d6d3d1"/>
        <rect x="520" y="100" width="110" height="680" fill="#d6d3d1"/>
        <rect x="1290" y="100" width="110" height="680" fill="#d6d3d1"/>
        <rect x="1610" y="100" width="110" height="680" fill="#d6d3d1"/>
        <rect x="780" y="280" width="360" height="500" rx="180" fill="#4c1d95" stroke="#fbbf24" stroke-width="18"/>
      </svg>`,
    ),
    makeBg(
      'bg-supermarket',
      'Siêu thị / Cửa hàng',
      'Đời sống',
      ['siêu thị', 'cửa hàng', 'chợ', 'supermarket', 'shop'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <rect width="1920" height="760" fill="#f1f5f9"/>
        <rect y="760" width="1920" height="320" fill="#cbd5e1"/>
        <rect x="160" y="180" width="480" height="520" fill="#334155"/>
        <rect x="180" y="240" width="440" height="30" fill="#94a3b8"/>
        <rect x="180" y="380" width="440" height="30" fill="#94a3b8"/>
        <rect x="180" y="520" width="440" height="30" fill="#94a3b8"/>
        <rect x="760" y="180" width="480" height="520" fill="#334155"/>
        <rect x="1360" y="420" width="440" height="340" fill="#0284c7"/>
      </svg>`,
    ),
    makeBg(
      'bg-restaurant',
      'Nhà hàng / Quán ăn',
      'Đời sống',
      ['nhà hàng', 'quán ăn', 'quán cà phê', 'restaurant', 'cafe'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">
        <rect width="1920" height="760" fill="#451a03"/>
        <rect y="760" width="1920" height="320" fill="#292524"/>
        <circle cx="520" cy="220" r="70" fill="#fde68a" opacity="0.4"/>
        <circle cx="960" cy="220" r="70" fill="#fde68a" opacity="0.4"/>
        <circle cx="1400" cy="220" r="70" fill="#fde68a" opacity="0.4"/>
        <rect x="260" y="180" width="380" height="320" fill="#1e293b" stroke="#92400e" stroke-width="16"/>
        <rect x="1280" y="180" width="380" height="320" fill="#1e293b" stroke="#92400e" stroke-width="16"/>
      </svg>`,
    ),

    // Built-in Props
    makeProp(
      'prop-table',
      'Bàn gỗ',
      ['bàn', 'table', 'desk'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <rect x="30" y="70" width="340" height="34" rx="8" fill="#854d0e"/>
        <rect x="60" y="104" width="26" height="170" fill="#713f12"/>
        <rect x="314" y="104" width="26" height="170" fill="#713f12"/>
        <rect x="95" y="104" width="18" height="130" fill="#522c0c"/>
        <rect x="287" y="104" width="18" height="130" fill="#522c0c"/>
      </svg>`,
      400,
      300,
    ),
    makeProp(
      'prop-gift',
      'Hộp quà',
      ['hộp quà', 'quà', 'hộp', 'gift', 'box'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 260">
        <rect x="40" y="95" width="180" height="135" rx="10" fill="#dc2626"/>
        <rect x="30" y="70" width="200" height="38" rx="8" fill="#ef4444"/>
        <rect x="115" y="70" width="30" height="160" fill="#facc15"/>
        <rect x="40" y="145" width="180" height="24" fill="#facc15"/>
        <path d="M130 70 C90 25, 65 55, 110 70 Z" fill="#fde047"/>
        <path d="M130 70 C170 25, 195 55, 150 70 Z" fill="#fde047"/>
      </svg>`,
      260,
      260,
    ),
    makeProp(
      'prop-chair',
      'Ghế tựa',
      ['ghế', 'chair'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 340">
        <rect x="65" y="40" width="130" height="130" rx="10" fill="#7c2d12"/>
        <rect x="55" y="165" width="150" height="26" rx="6" fill="#9a3412"/>
        <rect x="68" y="191" width="20" height="115" fill="#5c1d0c"/>
        <rect x="172" y="191" width="20" height="115" fill="#5c1d0c"/>
      </svg>`,
      260,
      340,
    ),
    makeProp(
      'prop-book',
      'Quyển sách',
      ['sách', 'quyển sách', 'vở', 'book'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200">
        <rect x="35" y="40" width="170" height="120" rx="10" fill="#1d4ed8"/>
        <rect x="45" y="50" width="150" height="100" rx="4" fill="#f8fafc"/>
        <line x1="120" y1="45" x2="120" y2="155" stroke="#94a3b8" stroke-width="4"/>
      </svg>`,
      240,
      200,
    ),
    makeProp(
      'prop-phone',
      'Điện thoại',
      ['điện thoại', 'phone', 'smartphone'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 280">
        <rect x="35" y="20" width="110" height="240" rx="18" fill="#0f172a" stroke="#64748b" stroke-width="6"/>
        <rect x="45" y="38" width="90" height="190" rx="8" fill="#38bdf8"/>
        <circle cx="90" cy="242" r="8" fill="#475569"/>
      </svg>`,
      180,
      280,
    ),
    makeProp(
      'prop-door',
      'Cánh cửa',
      ['cửa', 'cánh cửa', 'door'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 460">
        <rect x="35" y="20" width="210" height="420" rx="6" fill="#78350f" stroke="#451a03" stroke-width="12"/>
        <rect x="65" y="55" width="150" height="150" rx="4" fill="#92400e"/>
        <rect x="65" y="235" width="150" height="160" rx="4" fill="#92400e"/>
        <circle cx="210" cy="230" r="12" fill="#facc15"/>
      </svg>`,
      280,
      460,
    ),
    makeProp(
      'prop-tree',
      'Cây xanh',
      ['cây', 'cây xanh', 'tree'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 420">
        <rect x="135" y="230" width="50" height="170" rx="8" fill="#78350f"/>
        <circle cx="160" cy="175" r="100" fill="#15803d"/>
        <circle cx="110" cy="195" r="70" fill="#16a34a"/>
        <circle cx="210" cy="195" r="70" fill="#166534"/>
      </svg>`,
      320,
      420,
    ),
    makeProp(
      'prop-car',
      'Xe hơi',
      ['xe', 'ô tô', 'xe hơi', 'car'],
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 220">
        <path d="M 50 140 L 85 75 L 250 70 L 320 115 L 380 125 L 380 165 L 40 165 Z" fill="#0284c7"/>
        <polygon points="105,82 240,80 295,115 95,115" fill="#bae6fd"/>
        <circle cx="115" cy="170" r="34" fill="#1e293b" stroke="#cbd5e1" stroke-width="8"/>
        <circle cx="315" cy="170" r="34" fill="#1e293b" stroke="#cbd5e1" stroke-width="8"/>
      </svg>`,
      420,
      220,
    ),

    // Synthesized Procedural SFX Library (no external MP3 files needed)
    makeSfx('sfx-footsteps', 'Tiếng bước chân (Footsteps)', 'footsteps', 1.8, ['bước', 'đi', 'chân', 'footsteps']),
    makeSfx('sfx-door-open', 'Mở cửa (Door Opening)', 'door_open', 1.2, ['cửa', 'mở cửa', 'door']),
    makeSfx('sfx-door-close', 'Đóng cửa (Door Closing)', 'door_close', 0.9, ['đóng cửa', 'cửa']),
    makeSfx('sfx-wind', 'Tiếng gió (Wind)', 'wind', 3.5, ['gió', 'wind']),
    makeSfx('sfx-rain', 'Tiếng mưa (Rain)', 'rain', 4.0, ['mưa', 'rain']),
    makeSfx('sfx-birds', 'Tiếng chim hót (Birds)', 'birds', 3.0, ['chim', 'rừng', 'birds']),
    makeSfx('sfx-applause', 'Tiếng vỗ tay (Applause)', 'applause', 2.5, ['vỗ tay', 'hoan hô', 'applause']),
    makeSfx('sfx-explosion', 'Tiếng nổ (Explosion)', 'explosion', 1.5, ['nổ', 'va chạm', 'explosion']),
    makeSfx('sfx-magic', 'Hiệu ứng phép thuật (Magic)', 'magic', 2.0, ['phép thuật', 'quà', 'ngạc nhiên', 'magic']),
    makeSfx('sfx-bgm-warm', 'Nhạc nền ấm áp (Ambient Chords)', 'bgm_warm', 8.0, ['nhạc nền', 'nhạc', 'bgm']),
  ];
}

export const BUILTIN_EXPRESSIONS: ExpressionDef[] = [
  { id: 'neutral', name: 'Neutral', viName: 'Bình thường', description: 'Gương mặt tự nhiên thư giãn', intensity: 0.5, duration: 1.5, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 0, eyeOpen: 1, mouthCurve: 0, mouthOpen: 0 } },
  { id: 'happy', name: 'Happy', viName: 'Vui vẻ', description: 'Mỉm cười nhẹ nhàng, ánh mắt tươi', intensity: 0.75, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 4, eyeOpen: 0.9, mouthCurve: 0.7, mouthOpen: 0.1 } },
  { id: 'very_happy', name: 'Very Happy', viName: 'Rất vui', description: 'Nụ cười rạng rỡ, phấn khởi', intensity: 1.0, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 8, eyeOpen: 0.8, mouthCurve: 1.0, mouthOpen: 0.4 } },
  { id: 'sad', name: 'Sad', viName: 'Buồn bã', description: 'Lông mày chùng xuống, khóe miệng trễ', intensity: 0.75, duration: 2.5, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -12, eyeOpen: 0.65, mouthCurve: -0.6, mouthOpen: 0 } },
  { id: 'crying', name: 'Crying', viName: 'Đang khóc', description: 'Mắt nhắm hờ, miệng mếu', intensity: 0.95, duration: 2.5, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -18, eyeOpen: 0.25, mouthCurve: -0.9, mouthOpen: 0.45 } },
  { id: 'angry', name: 'Angry', viName: 'Tức giận', description: 'Cau mày mạnh, ánh mắt sắc', intensity: 0.9, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 18, eyeOpen: 0.85, mouthCurve: -0.7, mouthOpen: 0.2 } },
  { id: 'surprised', name: 'Surprised', viName: 'Ngạc nhiên', description: 'Mở to mắt, nhướng cao lông mày', intensity: 0.9, duration: 1.5, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 15, eyeOpen: 1.3, mouthCurve: 0, mouthOpen: 0.75 } },
  { id: 'scared', name: 'Scared', viName: 'Sợ hãi', description: 'Mắt mở lớn, lông mày nhíu lại', intensity: 0.9, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -14, eyeOpen: 1.25, mouthCurve: -0.5, mouthOpen: 0.6 } },
  { id: 'laughing', name: 'Laughing', viName: 'Cười lớn', description: 'Cười sảng khoái mở miệng', intensity: 1.0, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 6, eyeOpen: 0.4, mouthCurve: 1.0, mouthOpen: 0.8 } },
  { id: 'thinking', name: 'Thinking', viName: 'Suy nghĩ', description: 'Ánh mắt nhìn nghiêng, môi mím', intensity: 0.6, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 5, eyeOpen: 0.8, mouthCurve: -0.1, mouthOpen: 0 } },
  { id: 'confused', name: 'Confused', viName: 'Bối rối', description: 'Một bên mày nhướng nhẹ, nghiêng đầu', intensity: 0.7, duration: 1.8, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -6, eyeOpen: 0.95, mouthCurve: -0.25, mouthOpen: 0.1 } },
  { id: 'shy', name: 'Shy', viName: 'Ngại ngùng', description: 'Má ửng nhẹ, cười e thẹn', intensity: 0.65, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -4, eyeOpen: 0.75, mouthCurve: 0.4, mouthOpen: 0 } },
  { id: 'determined', name: 'Determined', viName: 'Quyết tâm', description: 'Ánh mắt kiên định, mày hơi hạ', intensity: 0.85, duration: 2.0, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: 10, eyeOpen: 0.95, mouthCurve: 0.1, mouthOpen: 0 } },
  { id: 'tired', name: 'Tired', viName: 'Mệt mỏi', description: 'Mí mắt trĩu xuống, thở dài', intensity: 0.7, duration: 2.5, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -8, eyeOpen: 0.4, mouthCurve: -0.3, mouthOpen: 0.15 } },
  { id: 'disappointed', name: 'Disappointed', viName: 'Thất vọng', description: 'Ánh nhìn buồn nhẹ, hơi cúi mặt', intensity: 0.75, duration: 2.2, compatibleCharacterIds: 'all', faceConfig: { eyebrowAngle: -10, eyeOpen: 0.6, mouthCurve: -0.5, mouthOpen: 0 } },
];

export const BUILTIN_POSES: PoseDef[] = [
  { id: 'standing', name: 'Standing', viName: 'Đứng thẳng', description: 'Tư thế đứng tự nhiên', boneRotations: { leftArm: 10, rightArm: -10, leftLeg: 0, rightLeg: 0, torso: 0 }, bodyTilt: 0, yOffset: 0 },
  { id: 'sitting', name: 'Sitting', viName: 'Đang ngồi', description: 'Ngồi trên ghế hoặc bề mặt', boneRotations: { leftArm: 22, rightArm: -22, leftLeg: -65, rightLeg: 65, torso: 0 }, bodyTilt: 0, yOffset: 42 },
  { id: 'kneeling', name: 'Kneeling', viName: 'Quỳ xuống', description: 'Tư thế quỳ một hoặc hai gối', boneRotations: { leftArm: 18, rightArm: -18, leftLeg: -45, rightLeg: 45, torso: 6 }, bodyTilt: 6, yOffset: 55 },
  { id: 'squatting', name: 'Squatting', viName: 'Ngồi xổm', description: 'Hạ thấp trọng tâm', boneRotations: { leftArm: 30, rightArm: -30, leftLeg: -55, rightLeg: 55, torso: 10 }, bodyTilt: 10, yOffset: 60 },
  { id: 'bending', name: 'Bending', viName: 'Cúi người', description: 'Cúi gập người về phía trước', boneRotations: { leftArm: 38, rightArm: -15, leftLeg: 0, rightLeg: 0, torso: 22 }, bodyTilt: 22, yOffset: 16 },
  { id: 'lying', name: 'Lying', viName: 'Đang nằm', description: 'Nằm ngang thư giãn hoặc ngã', boneRotations: { leftArm: 5, rightArm: -5, leftLeg: 0, rightLeg: 0, torso: 88 }, bodyTilt: 88, yOffset: 120 },
  { id: 'arms_crossed', name: 'Arms Crossed', viName: 'Khoanh tay', description: 'Hai tay khoanh trước ngực', boneRotations: { leftArm: -55, rightArm: 55, leftLeg: 0, rightLeg: 0, torso: 0 }, bodyTilt: 0, yOffset: 0 },
  { id: 'hands_raised', name: 'Hands Raised', viName: 'Giơ tay cao', description: 'Giơ hai tay lên thể hiện vui mừng hoặc ngạc nhiên', boneRotations: { leftArm: -140, rightArm: 140, leftLeg: 0, rightLeg: 0, torso: -4 }, bodyTilt: -4, yOffset: -8 },
  { id: 'holding_object', name: 'Holding Object', viName: 'Cầm đồ vật', description: 'Đưa tay ra phía trước giữ đồ vật', boneRotations: { leftArm: -60, rightArm: 60, leftLeg: 0, rightLeg: 0, torso: 4 }, bodyTilt: 4, yOffset: 0 },
  { id: 'pointing', name: 'Pointing', viName: 'Chỉ tay', description: 'Giơ một tay chỉ về phía mục tiêu', boneRotations: { leftArm: 12, rightArm: 85, leftLeg: 0, rightLeg: 0, torso: 4 }, bodyTilt: 4, yOffset: 0 },
];

export const BUILTIN_ACTIONS: ActionDef[] = [
  { id: 'idle', name: 'Idle', viName: 'Đứng yên / Thở nhẹ', description: 'Nhấp nhô nhẹ theo nhịp thở', duration: 2.0, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: true, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0, scaleY: 1 }, { time: 0.5, offsetY: -4, scaleY: 1.015 }, { time: 1, offsetY: 0, scaleY: 1 }] },
  { id: 'walk', name: 'Walk', viName: 'Bước đi', description: 'Di chuyển bước tới đều đặn', duration: 2.4, speed: 1, direction: 'right', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetX: 0, offsetY: 0 }, { time: 0.25, offsetX: 60, offsetY: -10 }, { time: 0.5, offsetX: 120, offsetY: 0 }, { time: 0.75, offsetX: 180, offsetY: -10 }, { time: 1, offsetX: 240, offsetY: 0 }] },
  { id: 'run', name: 'Run', viName: 'Chạy nhanh', description: 'Chạy nhanh qua khung hình', duration: 1.5, speed: 1.6, direction: 'right', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetX: 0, offsetY: 0, rotation: 8 }, { time: 0.5, offsetX: 180, offsetY: -18, rotation: 10 }, { time: 1, offsetX: 360, offsetY: 0, rotation: 0 }] },
  { id: 'jump', name: 'Jump', viName: 'Nhảy lên', description: 'Bật nhảy lên cao rồi đáp xuống', duration: 1.0, speed: 1, direction: 'center', startPose: 'squatting', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0, scaleY: 0.92 }, { time: 0.45, offsetY: -120, scaleY: 1.06 }, { time: 1, offsetY: 0, scaleY: 1 }] },
  { id: 'sit', name: 'Sit', viName: 'Ngồi xuống', description: 'Hạ trọng tâm vào tư thế ngồi', duration: 1.2, speed: 1, direction: 'center', startPose: 'standing', endPose: 'sitting', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0 }, { time: 1, offsetY: 42 }] },
  { id: 'stand', name: 'Stand', viName: 'Đứng dậy', description: 'Đứng dậy từ tư thế ngồi/quỳ', duration: 1.2, speed: 1, direction: 'center', startPose: 'sitting', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 42 }, { time: 1, offsetY: 0 }] },
  { id: 'wave', name: 'Wave', viName: 'Vẫy tay chào', description: 'Đưa tay vẫy qua lại thân thiện', duration: 1.6, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: true, compatibleCharacterIds: 'all', keyframes: [{ time: 0, rotation: 0, boneOverrides: { rightArm: 120 } }, { time: 0.5, rotation: 4, boneOverrides: { rightArm: 155 } }, { time: 1, rotation: 0, boneOverrides: { rightArm: 120 } }] },
  { id: 'talk', name: 'Talk', viName: 'Nói chuyện', description: 'Nhấp nhô nhẹ khi thoại', duration: 1.5, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: true, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0 }, { time: 0.3, offsetY: -5 }, { time: 0.7, offsetY: -2 }, { time: 1, offsetY: 0 }] },
  { id: 'turn_head', name: 'Turn Head', viName: 'Quay đầu', description: 'Xoay hướng đầu sang hai bên', duration: 1.0, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, rotation: 0 }, { time: 0.5, rotation: -8 }, { time: 1, rotation: 0 }] },
  { id: 'blink', name: 'Blink', viName: 'Chớp mắt', description: 'Chớp mắt tự nhiên', duration: 0.4, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, scaleY: 1 }, { time: 0.5, scaleY: 0.99 }, { time: 1, scaleY: 1 }] },
  { id: 'smile', name: 'Smile', viName: 'Mỉm cười', description: 'Nghiêng đầu vui vẻ', duration: 1.2, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, rotation: 0 }, { time: 0.5, rotation: 4, offsetY: -4 }, { time: 1, rotation: 0, offsetY: 0 }] },
  { id: 'cry', name: 'Cry', viName: 'Khóc nức nở', description: 'Run nhẹ vai khi khóc', duration: 2.0, speed: 1, direction: 'center', startPose: 'standing', endPose: 'standing', loop: true, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0 }, { time: 0.25, offsetY: 5 }, { time: 0.5, offsetY: 0 }, { time: 0.75, offsetY: 5 }, { time: 1, offsetY: 0 }] },
  { id: 'look_left', name: 'Look Left', viName: 'Nhìn sang trái', description: 'Quay người nhìn về bên trái', duration: 1.0, speed: 1, direction: 'left', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, scaleX: 1 }, { time: 1, scaleX: -1 }] },
  { id: 'look_right', name: 'Look Right', viName: 'Nhìn sang phải', description: 'Quay người nhìn về bên phải', duration: 1.0, speed: 1, direction: 'right', startPose: 'standing', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, scaleX: -1 }, { time: 1, scaleX: 1 }] },
  { id: 'fall', name: 'Fall', viName: 'Ngã xuống', description: 'Mất thăng bằng và ngã xuống sàn', duration: 1.1, speed: 1, direction: 'center', startPose: 'standing', endPose: 'lying', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, rotation: 0, offsetY: 0 }, { time: 1, rotation: 85, offsetY: 110 }] },
  { id: 'rise', name: 'Rise', viName: 'Đứng lên lại', description: 'Gượng dậy từ mặt đất', duration: 1.4, speed: 1, direction: 'center', startPose: 'lying', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, rotation: 85, offsetY: 110 }, { time: 1, rotation: 0, offsetY: 0 }] },
  { id: 'open_door', name: 'Open Door', viName: 'Mở cửa', description: 'Bước tới và đưa tay mở cửa', duration: 1.6, speed: 1, direction: 'forward', startPose: 'standing', endPose: 'holding_object', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetX: 0 }, { time: 0.6, offsetX: 60, boneOverrides: { rightArm: 75 } }, { time: 1, offsetX: 60, boneOverrides: { rightArm: 20 } }] },
  { id: 'pick_up_object', name: 'Pick Up Object', viName: 'Nhặt / Cầm đồ vật', description: 'Cúi xuống nhặt đồ vật lên', duration: 1.6, speed: 1, direction: 'center', startPose: 'standing', endPose: 'holding_object', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0, rotation: 0 }, { time: 0.5, offsetY: 22, rotation: 18 }, { time: 1, offsetY: 0, rotation: 0 }] },
  { id: 'put_down_object', name: 'Put Down Object', viName: 'Đặt đồ vật xuống', description: 'Cúi nhẹ đặt đồ vật xuống bàn/sàn', duration: 1.5, speed: 1, direction: 'center', startPose: 'holding_object', endPose: 'standing', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0, rotation: 0 }, { time: 0.5, offsetY: 18, rotation: 16 }, { time: 1, offsetY: 0, rotation: 0 }] },
  { id: 'hold_object', name: 'Hold Object', viName: 'Giữ / Mở hộp đồ vật', description: 'Đưa tay giữ và mở vật phẩm', duration: 1.8, speed: 1, direction: 'center', startPose: 'holding_object', endPose: 'holding_object', loop: false, compatibleCharacterIds: 'all', keyframes: [{ time: 0, offsetY: 0, boneOverrides: { leftArm: -55, rightArm: 55 } }, { time: 0.5, offsetY: -6, boneOverrides: { leftArm: -80, rightArm: 80 } }, { time: 1, offsetY: 0, boneOverrides: { leftArm: -55, rightArm: 55 } }] },
];

export function createDefaultStarterCharacters(): CharacterProfile[] {
  const now = Date.now();
  return [
    {
      id: 'char-boy-an',
      name: 'Cậu bé An',
      type: '2d',
      referenceAssetIds: [],
      description: 'Nhân vật 2D phân lớp mặc áo xanh năng động, có thể điều chỉnh biểu cảm và khớp xương.',
      clothing: 'Áo thun xanh dương, quần short nâu',
      bodyProportions: { heightScale: 1, widthScale: 1, headRatio: 1 },
      locked: true,
      aliases: ['an', 'cậu bé', 'bé trai', 'bạn nam', 'cậu ấy', 'em bé'],
      defaultExpressionId: 'neutral',
      defaultPoseId: 'standing',
      expressionAssetMap: {},
      poseAssetMap: {},
      modular2DParts: [
        { id: 'p-head', slot: 'head', shape: 'round', color: '#fbd3b6', x: 0, y: -95, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-hair', slot: 'hair', shape: 'spiky', color: '#1e293b', x: 0, y: -125, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-eyes', slot: 'eyes', shape: 'round', color: '#0f172a', x: 0, y: -98, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-nose', slot: 'nose', shape: 'dot', color: '#e0a986', x: 0, y: -88, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-mouth', slot: 'mouth', shape: 'smile', color: '#b91c1c', x: 0, y: -74, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-body', slot: 'body', shape: 'torso', color: '#2563eb', x: 0, y: -10, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-larm', slot: 'leftArm', shape: 'limb', color: '#fbd3b6', x: -38, y: -35, scaleX: 1, scaleY: 1, rotation: 12 },
        { id: 'p-rarm', slot: 'rightArm', shape: 'limb', color: '#fbd3b6', x: 38, y: -35, scaleX: 1, scaleY: 1, rotation: -12 },
        { id: 'p-lleg', slot: 'leftLeg', shape: 'limb', color: '#78350f', x: -18, y: 55, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-rleg', slot: 'rightLeg', shape: 'limb', color: '#78350f', x: 18, y: 55, scaleX: 1, scaleY: 1, rotation: 0 },
        { id: 'p-cloth', slot: 'clothing', shape: 'collar', color: '#1d4ed8', x: 0, y: -48, scaleX: 1, scaleY: 1, rotation: 0 },
      ],
      rig2DBones: [
        { id: 'bone-root', name: 'Hông (Root)', parentId: null, x: 0, y: 30, length: 40, rotation: 0, weight: 1, boundPartSlot: 'body' },
        { id: 'bone-torso', name: 'Thân trên', parentId: 'bone-root', x: 0, y: -15, length: 55, rotation: 0, weight: 1, boundPartSlot: 'body' },
        { id: 'bone-head', name: 'Đầu', parentId: 'bone-torso', x: 0, y: -70, length: 45, rotation: 0, weight: 1, boundPartSlot: 'head' },
        { id: 'bone-larm', name: 'Tay trái', parentId: 'bone-torso', x: -34, y: -42, length: 55, rotation: 12, weight: 0.9, boundPartSlot: 'leftArm' },
        { id: 'bone-rarm', name: 'Tay phải', parentId: 'bone-torso', x: 34, y: -42, length: 55, rotation: -12, weight: 0.9, boundPartSlot: 'rightArm' },
        { id: 'bone-lleg', name: 'Chân trái', parentId: 'bone-root', x: -18, y: 40, length: 65, rotation: 0, weight: 1, boundPartSlot: 'leftLeg' },
        { id: 'bone-rleg', name: 'Chân phải', parentId: 'bone-root', x: 18, y: 40, length: 65, rotation: 0, weight: 1, boundPartSlot: 'rightLeg' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'char-girl-mai-3d',
      name: 'Cô bé Mai (3D)',
      type: '3d',
      referenceAssetIds: [],
      description: 'Nhân vật 3D tạo từ hình khối cơ bản với hệ thống khớp bộ phận, có thể xuất file GLB.',
      clothing: 'Áo cam san hô, váy xanh ngọc',
      bodyProportions: { heightScale: 1, widthScale: 1, headRatio: 1 },
      locked: true,
      aliases: ['mai', 'cô bé', 'bé gái', 'bạn nữ', 'cô ấy'],
      defaultExpressionId: 'happy',
      defaultPoseId: 'standing',
      expressionAssetMap: {},
      poseAssetMap: {},
      primitive3DParts: [
        { id: '3d-head', slot: 'head', geometry: 'sphere', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [0, 1.55, 0], scale: [0.28, 0.3, 0.28], rotation: [0, 0, 0] },
        { id: '3d-body', slot: 'body', geometry: 'capsule', color: '#f97316', roughness: 0.5, metalness: 0.1, position: [0, 0.95, 0], scale: [0.28, 0.38, 0.2], rotation: [0, 0, 0] },
        { id: '3d-larm', slot: 'leftArm', geometry: 'capsule', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [-0.36, 1.0, 0], scale: [0.09, 0.26, 0.09], rotation: [0, 0, 0.2] },
        { id: '3d-rarm', slot: 'rightArm', geometry: 'capsule', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [0.36, 1.0, 0], scale: [0.09, 0.26, 0.09], rotation: [0, 0, -0.2] },
        { id: '3d-lleg', slot: 'leftLeg', geometry: 'cylinder', color: '#0ea5e9', roughness: 0.6, metalness: 0.1, position: [-0.14, 0.36, 0], scale: [0.1, 0.65, 0.1], rotation: [0, 0, 0] },
        { id: '3d-rleg', slot: 'rightLeg', geometry: 'cylinder', color: '#0ea5e9', roughness: 0.6, metalness: 0.1, position: [0.14, 0.36, 0], scale: [0.1, 0.65, 0.1], rotation: [0, 0, 0] },
        { id: '3d-eyes', slot: 'eyes', geometry: 'sphere', color: '#0f172a', roughness: 0.2, metalness: 0.2, position: [0, 1.58, 0.25], scale: [0.14, 0.05, 0.05], rotation: [0, 0, 0] },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
