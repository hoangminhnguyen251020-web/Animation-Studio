import type {
  ActionDef,
  AssetRecord,
  CameraShotType,
  CharacterProfile,
  ParsedActionStep,
  PromptParseResult,
  SceneLightingConfig,
} from '@/src/types/studio';

const NEGATION_PREFIXES = [
  'không hề',
  'không còn',
  'chẳng hề',
  'không phải',
  'chưa từng',
  'không',
  'chẳng',
  'chưa',
  'đừng',
  'not',
  'never',
  'no longer',
];

const EXPRESSION_RULES: Array<{
  id: string;
  keywords: string[];
  negatedFallback?: string;
}> = [
  { id: 'very_happy', keywords: ['rất vui', 'vô cùng vui', 'hạnh phúc', 'phấn khởi', 'sung sướng', 'very happy'] },
  { id: 'happy', keywords: ['vui vẻ', 'vui mừng', 'mỉm cười', 'hân hoan', 'vui', 'happy', 'smile'], negatedFallback: 'disappointed' },
  { id: 'laughing', keywords: ['cười lớn', 'cười vang', 'cười sảng khoái', 'bật cười', 'laughing'] },
  { id: 'crying', keywords: ['khóc nức nở', 'bật khóc', 'rơi nước mắt', 'khóc', 'crying'] },
  { id: 'sad', keywords: ['buồn bã', 'u sầu', 'tủi thân', 'buồn', 'sad'], negatedFallback: 'neutral' },
  { id: 'angry', keywords: ['tức giận', 'nổi giận', 'cáu gắt', 'bực bội', 'giận dữ', 'giận', 'angry'] },
  { id: 'surprised', keywords: ['ngạc nhiên', 'kinh ngạc', 'sửng sốt', 'bất ngờ', 'giật mình', 'há hốc', 'surprised'] },
  { id: 'scared', keywords: ['sợ hãi', 'hoảng hốt', 'khiếp sợ', 'run rẩy', 'lo sợ', 'sợ', 'scared'] },
  { id: 'thinking', keywords: ['suy nghĩ', 'ngẫm nghĩ', 'trầm ngâm', 'cân nhắc', 'thinking'] },
  { id: 'confused', keywords: ['bối rối', 'ngơ ngác', 'khó hiểu', 'lúng túng', 'hoang mang', 'confused'] },
  { id: 'shy', keywords: ['ngại ngùng', 'xấu hổ', 'e thẹn', 'ngượng', 'đỏ mặt', 'shy'] },
  { id: 'determined', keywords: ['quyết tâm', 'kiên định', 'mạnh mẽ', 'tự tin', 'determined'] },
  { id: 'tired', keywords: ['mệt mỏi', 'kiệt sức', 'uể oải', 'buồn ngủ', 'ngáp', 'tired'] },
  { id: 'disappointed', keywords: ['thất vọng', 'chán nản', 'hụt hẫng', 'tiếc nuối', 'disappointed'] },
];

const POSE_RULES: Array<{ id: string; keywords: string[] }> = [
  { id: 'standing', keywords: ['đang đứng', 'đứng thẳng', 'đứng yên', 'đứng dậy', 'standing'] },
  { id: 'sitting', keywords: ['ngồi xuống', 'đang ngồi', 'ngồi trên', 'sitting'] },
  { id: 'kneeling', keywords: ['quỳ xuống', 'quỳ gối', 'đang quỳ', 'kneeling'] },
  { id: 'squatting', keywords: ['ngồi xổm', 'ngồi thụp', 'squatting'] },
  { id: 'bending', keywords: ['cúi xuống', 'cúi người', 'cúi gập', 'nghiêng người', 'bending'] },
  { id: 'lying', keywords: ['nằm xuống', 'đang nằm', 'nằm dài', 'lying'] },
  { id: 'arms_crossed', keywords: ['khoanh tay', 'arms crossed'] },
  { id: 'hands_raised', keywords: ['giơ tay', 'giơ hai tay', 'vung tay lên', 'hands raised'] },
  { id: 'holding_object', keywords: ['cầm', 'ôm', 'giữ', 'nâng', 'bưng', 'holding'] },
  { id: 'pointing', keywords: ['chỉ tay', 'chỉ về', 'pointing'] },
];

const ACTION_RULES: Array<{
  actionId: string;
  label: string;
  keywords: string[];
  duration: number;
  startPose: string;
  endPose: string;
}> = [
  { actionId: 'open_door', label: 'Mở cửa bước vào', keywords: ['mở cửa', 'open door'], duration: 1.6, startPose: 'standing', endPose: 'standing' },
  { actionId: 'walk', label: 'Bước đi / Tiến lại gần', keywords: ['bước vào', 'tiến lại', 'tiến tới', 'đi bộ', 'đi tới', 'bước tới', 'bước đi', 'đi vào', 'walk'], duration: 2.4, startPose: 'standing', endPose: 'standing' },
  { actionId: 'run', label: 'Chạy nhanh', keywords: ['chạy tới', 'chạy nhanh', 'chạy vào', 'chạy', 'run'], duration: 1.5, startPose: 'standing', endPose: 'standing' },
  { actionId: 'jump', label: 'Nhảy lên', keywords: ['nhảy lên', 'bật nhảy', 'nhảy', 'jump'], duration: 1.0, startPose: 'squatting', endPose: 'standing' },
  { actionId: 'sit', label: 'Ngồi xuống', keywords: ['ngồi xuống', 'ngồi vào', 'sit'], duration: 1.2, startPose: 'standing', endPose: 'sitting' },
  { actionId: 'stand', label: 'Đứng dậy', keywords: ['đứng dậy', 'đứng lên', 'stand'], duration: 1.2, startPose: 'sitting', endPose: 'standing' },
  { actionId: 'wave', label: 'Vẫy tay chào', keywords: ['vẫy tay', 'chào hỏi', 'wave'], duration: 1.6, startPose: 'standing', endPose: 'standing' },
  { actionId: 'talk', label: 'Nói chuyện / Thoại', keywords: ['nói rằng', 'trò chuyện', 'hỏi rằng', 'thốt lên', 'nói', 'hỏi', 'đáp', 'kể', 'talk'], duration: 2.0, startPose: 'standing', endPose: 'standing' },
  { actionId: 'turn_head', label: 'Quay đầu nhìn', keywords: ['nhìn thấy', 'quay đầu', 'ngoái lại', 'nhìn quanh', 'turn head'], duration: 1.0, startPose: 'standing', endPose: 'standing' },
  { actionId: 'look_left', label: 'Nhìn sang trái', keywords: ['nhìn sang trái', 'quay trái', 'look left'], duration: 1.0, startPose: 'standing', endPose: 'standing' },
  { actionId: 'look_right', label: 'Nhìn sang phải', keywords: ['nhìn sang phải', 'quay phải', 'look right'], duration: 1.0, startPose: 'standing', endPose: 'standing' },
  { actionId: 'pick_up_object', label: 'Cúi xuống nhặt / Cầm vật', keywords: ['nhặt lên', 'nhặt', 'cầm lấy', 'cầm lên', 'pick up'], duration: 1.6, startPose: 'bending', endPose: 'holding_object' },
  { actionId: 'hold_object', label: 'Giữ / Mở vật phẩm', keywords: ['mở hộp', 'mở quà', 'mở ra', 'giữ chặt', 'ôm lấy', 'hold'], duration: 1.8, startPose: 'holding_object', endPose: 'holding_object' },
  { actionId: 'put_down_object', label: 'Đặt đồ vật xuống', keywords: ['đặt xuống', 'bỏ xuống', 'put down'], duration: 1.5, startPose: 'holding_object', endPose: 'standing' },
  { actionId: 'fall', label: 'Ngã xuống', keywords: ['ngã xuống', 'té ngã', 'vấp ngã', 'fall'], duration: 1.1, startPose: 'standing', endPose: 'lying' },
  { actionId: 'rise', label: 'Đứng lên lại', keywords: ['gượng dậy', 'đứng lên lại', 'rise'], duration: 1.4, startPose: 'lying', endPose: 'standing' },
  { actionId: 'smile', label: 'Mỉm cười', keywords: ['mỉm cười', 'cười tươi', 'smile'], duration: 1.2, startPose: 'standing', endPose: 'standing' },
  { actionId: 'cry', label: 'Khóc nức nở', keywords: ['khóc nức nở', 'bật khóc', 'khóc', 'cry'], duration: 2.0, startPose: 'standing', endPose: 'standing' },
];

const BACKGROUND_KEYWORDS: Array<{ keyword: string; category: string; aliases: string[] }> = [
  { keyword: 'phòng ngủ', category: 'Nội thất', aliases: ['phòng ngủ', 'giường ngủ', 'trong phòng', 'căn phòng', 'bedroom'] },
  { keyword: 'trường học', category: 'Giáo dục', aliases: ['trường học', 'lớp học', 'giảng đường', 'bảng đen', 'classroom', 'school'] },
  { keyword: 'siêu thị', category: 'Đô thị', aliases: ['siêu thị', 'cửa hàng', 'tạp hóa', 'supermarket'] },
  { keyword: 'khu rừng', category: 'Thiên nhiên', aliases: ['khu rừng', 'rừng rậm', 'rừng cây', 'trong rừng', 'forest'] },
  { keyword: 'bãi biển', category: 'Thiên nhiên', aliases: ['bãi biển', 'bờ biển', 'biển xanh', 'beach'] },
  { keyword: 'thành phố', category: 'Đô thị', aliases: ['thành phố', 'đường phố', 'con phố', 'vỉa hè', 'city'] },
  { keyword: 'cung điện', category: 'Cổ tích', aliases: ['cung điện', 'lâu đài', 'hoàng cung', 'palace'] },
  { keyword: 'nhà hàng', category: 'Đời sống', aliases: ['nhà hàng', 'quán ăn', 'quán cà phê', 'restaurant'] },
];

const PROP_KEYWORDS: Array<{ keyword: string; aliases: string[] }> = [
  { keyword: 'hộp quà', aliases: ['hộp quà', 'món quà', 'gói quà', 'gift'] },
  { keyword: 'bàn', aliases: ['trên bàn', 'cái bàn', 'chiếc bàn', 'bàn gỗ', 'bàn học', 'table'] },
  { keyword: 'ghế', aliases: ['chiếc ghế', 'cái ghế', 'ghế tựa', 'chair'] },
  { keyword: 'sách', aliases: ['quyển sách', 'cuốn sách', 'trang sách', 'book'] },
  { keyword: 'điện thoại', aliases: ['điện thoại', 'smartphone', 'phone'] },
  { keyword: 'cửa', aliases: ['cánh cửa', 'cửa chính', 'cửa phòng', 'door'] },
  { keyword: 'cây', aliases: ['cái cây', 'gốc cây', 'cây xanh', 'tree'] },
  { keyword: 'xe', aliases: ['chiếc xe', 'xe hơi', 'ô tô', 'car'] },
];

const SFX_RULES: Array<{ sfxPresetId: string; label: string; keywords: string[] }> = [
  { sfxPresetId: 'footsteps', label: 'Tiếng bước chân', keywords: ['bước vào', 'bước đi', 'tiến lại', 'đi bộ', 'chạy'] },
  { sfxPresetId: 'door_open', label: 'Mở cửa', keywords: ['mở cửa', 'bước vào phòng'] },
  { sfxPresetId: 'door_close', label: 'Đóng cửa', keywords: ['đóng cửa'] },
  { sfxPresetId: 'wind', label: 'Tiếng gió thổi', keywords: ['gió', 'thổi', 'bão'] },
  { sfxPresetId: 'rain', label: 'Tiếng mưa rơi', keywords: ['mưa', 'cơn mưa', 'ướt'] },
  { sfxPresetId: 'birds', label: 'Tiếng chim hót', keywords: ['chim', 'khu rừng', 'buổi sáng', 'công viên'] },
  { sfxPresetId: 'applause', label: 'Tiếng vỗ tay', keywords: ['vỗ tay', 'chúc mừng', 'hoan hô'] },
  { sfxPresetId: 'explosion', label: 'Tiếng nổ / Va chạm', keywords: ['nổ', 'rầm', 'va chạm', 'ngã'] },
  { sfxPresetId: 'magic', label: 'Hiệu ứng bất ngờ / Phép thuật', keywords: ['ngạc nhiên', 'hộp quà', 'phép thuật', 'lấp lánh', 'kỳ diệu'] },
];

function isNegatedAt(textLower: string, matchIndex: number): boolean {
  const windowStart = Math.max(0, matchIndex - 22);
  const before = textLower.slice(windowStart, matchIndex);
  return NEGATION_PREFIXES.some((neg) => {
    const regex = new RegExp(`(?:^|\\s|[.,;!?])${neg}\\s*$`, 'i');
    return regex.test(before) || before.includes(` ${neg} `);
  });
}

export function parseVietnameseScenePrompt(
  prompt: string,
  characters: CharacterProfile[],
  assets: AssetRecord[],
  actions: ActionDef[],
  explicitDialogue?: string,
): PromptParseResult {
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();
  const missingWarnings: string[] = [];

  // 1. Extract dialogues from quotes "..." or "Name: ..."
  const dialogues: Array<{ speaker: string; text: string }> = [];
  const quoteRegex = /"([^"]+)"|“([^”]+)”/g;
  let qm: RegExpExecArray | null;
  while ((qm = quoteRegex.exec(trimmed)) !== null) {
    const speech = (qm[1] || qm[2] || '').trim();
    if (speech) {
      dialogues.push({ speaker: 'Nhân vật chính', text: speech });
    }
  }
  if (explicitDialogue && explicitDialogue.trim()) {
    const lines = explicitDialogue
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0 && colonIdx < 32) {
        dialogues.push({
          speaker: line.slice(0, colonIdx).trim(),
          text: line.slice(colonIdx + 1).trim(),
        });
      } else {
        dialogues.push({ speaker: 'Nhân vật chính', text: line });
      }
    }
  }

  // 2. Character Matching
  const detectedCharacters: PromptParseResult['detectedCharacters'] = [];
  const matchedIds = new Set<string>();

  for (const char of characters) {
    const candidatesToCheck = [char.name.toLowerCase(), ...char.aliases.map((a) => a.toLowerCase())];
    const hit = candidatesToCheck.find((alias) => alias && lower.includes(alias));
    if (hit) {
      matchedIds.add(char.id);
      detectedCharacters.push({
        extractedName: hit,
        matchedCharacterId: char.id,
        confidence: hit === char.name.toLowerCase() ? 'exact' : 'alias',
        candidates: [char.id],
      });
    }
  }

  // Check generic role words if no character matched yet
  if (detectedCharacters.length === 0) {
    const genericHints = ['cậu bé', 'cô bé', 'nhân vật', 'anh ấy', 'cô ấy', 'ông', 'bà', 'bạn nhỏ'];
    const foundHint = genericHints.find((h) => lower.includes(h));
    if (foundHint) {
      const matchingChars = characters.filter(
        (c) =>
          c.name.toLowerCase().includes(foundHint) ||
          c.aliases.some((a) => a.toLowerCase().includes(foundHint)),
      );
      if (matchingChars.length === 1) {
        detectedCharacters.push({
          extractedName: foundHint,
          matchedCharacterId: matchingChars[0].id,
          confidence: 'alias',
          candidates: [matchingChars[0].id],
        });
      } else if (matchingChars.length > 1) {
        detectedCharacters.push({
          extractedName: foundHint,
          confidence: 'ambiguous',
          candidates: matchingChars.map((c) => c.id),
        });
      } else {
        detectedCharacters.push({
          extractedName: foundHint,
          confidence: 'missing',
          candidates: [],
        });
        missingWarnings.push(
          `Chưa tìm thấy nhân vật khớp với "${foundHint}" trong Character Library. Hãy chọn hoặc tải lên nhân vật phù hợp.`,
        );
      }
    } else if (trimmed.length > 0) {
      missingWarnings.push(
        'Chưa xác định được tên nhân vật trong prompt. Hãy chọn nhân vật từ Character Library hoặc tải ảnh mới.',
      );
    }
  }

  // Attach speaker to first matched character if generic
  if (detectedCharacters[0]?.matchedCharacterId && dialogues.length > 0) {
    const charObj = characters.find((c) => c.id === detectedCharacters[0].matchedCharacterId);
    if (charObj) {
      dialogues.forEach((d) => {
        if (d.speaker === 'Nhân vật chính') d.speaker = charObj.name;
      });
    }
  }

  // 3. Expression Matching with Negation Context
  const detectedExpressions: PromptParseResult['detectedExpressions'] = [];
  for (const rule of EXPRESSION_RULES) {
    for (const kw of rule.keywords) {
      const idx = lower.indexOf(kw);
      if (idx !== -1) {
        const negated = isNegatedAt(lower, idx);
        if (negated) {
          if (rule.negatedFallback) {
            detectedExpressions.push({
              expressionId: rule.negatedFallback,
              reason: `Phát hiện phủ định trước "${kw}" → chuyển sang ${rule.negatedFallback}`,
              negated: true,
            });
          } else {
            detectedExpressions.push({
              expressionId: 'neutral',
              reason: `Phủ định "${kw}" → giữ biểu cảm trung tính`,
              negated: true,
            });
          }
        } else {
          detectedExpressions.push({
            expressionId: rule.id,
            reason: `Khớp từ khóa ngữ cảnh "${kw}"`,
            negated: false,
          });
        }
        break;
      }
    }
  }

  // 4. Pose Matching
  const detectedPoses: PromptParseResult['detectedPoses'] = [];
  for (const pRule of POSE_RULES) {
    for (const kw of pRule.keywords) {
      const idx = lower.indexOf(kw);
      if (idx !== -1 && !isNegatedAt(lower, idx)) {
        detectedPoses.push({
          poseId: pRule.id,
          reason: `Khớp tư thế "${kw}"`,
        });
        break;
      }
    }
  }

  // 5. Action Planner (sorted by order of appearance in sentence!)
  const foundActionMatches: Array<{ index: number; rule: (typeof ACTION_RULES)[number] }> = [];
  for (const aRule of ACTION_RULES) {
    let bestIndex = Number.MAX_SAFE_INTEGER;
    for (const kw of aRule.keywords) {
      const idx = lower.indexOf(kw);
      if (idx !== -1 && !isNegatedAt(lower, idx) && idx < bestIndex) {
        bestIndex = idx;
      }
    }
    if (bestIndex !== Number.MAX_SAFE_INTEGER) {
      foundActionMatches.push({ index: bestIndex, rule: aRule });
    }
  }
  foundActionMatches.sort((a, b) => a.index - b.index);

  const actionSequence: ParsedActionStep[] = [];
  let cursorTime = 0;
  for (let i = 0; i < foundActionMatches.length; i++) {
    const item = foundActionMatches[i].rule;
    const libraryAction = actions.find((a) => a.id === item.actionId);
    const dur = libraryAction ? libraryAction.duration : item.duration;
    actionSequence.push({
      id: `step-${i}-${item.actionId}`,
      actionId: item.actionId,
      label: libraryAction ? libraryAction.viName : item.label,
      startTime: Number(cursorTime.toFixed(2)),
      duration: dur,
      speed: libraryAction?.speed ?? 1,
      startPose: item.startPose,
      endPose: item.endPose,
      transition: i === 0 ? 'ease-in' : 'smooth-blend',
      matched: Boolean(libraryAction),
    });
    cursorTime += dur;
  }

  if (actionSequence.length === 0 && trimmed.length > 0) {
    actionSequence.push({
      id: 'step-0-idle',
      actionId: 'idle',
      label: 'Đứng yên / Thở nhẹ (Mặc định)',
      startTime: 0,
      duration: 3.0,
      speed: 1,
      startPose: detectedPoses[0]?.poseId || 'standing',
      endPose: detectedPoses[0]?.poseId || 'standing',
      transition: 'smooth-blend',
      matched: true,
    });
    cursorTime = 3.0;
  }

  // 6. Background Matcher
  let detectedBackground: PromptParseResult['detectedBackground'] = null;
  const bgAssets = assets.filter((a) => a.kind === 'background');
  for (const bgRule of BACKGROUND_KEYWORDS) {
    const hitAlias = bgRule.aliases.find((alias) => lower.includes(alias));
    if (hitAlias) {
      const matched = bgAssets.find(
        (asset) =>
          asset.name.toLowerCase().includes(bgRule.keyword) ||
          asset.tags.some((t) => bgRule.aliases.includes(t.toLowerCase()) || t.toLowerCase() === bgRule.keyword),
      );
      detectedBackground = {
        keyword: bgRule.keyword,
        category: bgRule.category,
        matchedAssetId: matched?.id,
      };
      if (!matched) {
        missingWarnings.push(
          `Bối cảnh "${bgRule.keyword}" chưa có trong Background Library. Hãy tải ảnh bối cảnh lên hoặc chọn bối cảnh thay thế.`,
        );
      }
      break;
    }
  }
  if (!detectedBackground && (lower.includes('phòng') || lower.includes('nhà'))) {
    const roomAsset = bgAssets.find((a) => a.id === 'bg-bedroom' || a.tags.includes('phòng'));
    detectedBackground = {
      keyword: 'phòng',
      category: 'Nội thất',
      matchedAssetId: roomAsset?.id,
    };
  }

  // 7. Props Matcher
  const detectedProps: PromptParseResult['detectedProps'] = [];
  const propAssets = assets.filter((a) => a.kind === 'prop');
  for (const pRule of PROP_KEYWORDS) {
    const hit = pRule.aliases.find((alias) => lower.includes(alias));
    if (hit) {
      const matched = propAssets.find(
        (a) =>
          a.name.toLowerCase().includes(pRule.keyword) ||
          a.tags.some((t) => t.toLowerCase().includes(pRule.keyword) || pRule.aliases.includes(t.toLowerCase())),
      );
      detectedProps.push({
        keyword: pRule.keyword,
        matchedAssetId: matched?.id,
      });
      if (!matched) {
        missingWarnings.push(
          `Đạo cụ "${pRule.keyword}" chưa có trong thư viện. Bạn có thể tải ảnh PNG đạo cụ lên.`,
        );
      }
    }
  }

  // 8. Audio / SFX Planner
  const suggestedSfx: PromptParseResult['suggestedSfx'] = [];
  for (const sfx of SFX_RULES) {
    const kw = sfx.keywords.find((k) => lower.includes(k));
    if (kw) {
      suggestedSfx.push({
        sfxPresetId: sfx.sfxPresetId,
        label: sfx.label,
        reason: `Gợi ý từ hành động/ngữ cảnh "${kw}"`,
      });
    }
  }

  // 9. Camera & Lighting Planner
  let suggestedCamera: CameraShotType = 'medium';
  if (lower.includes('cận cảnh') || lower.includes('khuôn mặt') || detectedExpressions.length > 0) {
    suggestedCamera = actionSequence.length > 1 ? 'tracking' : 'close-up';
  }
  if (lower.includes('toàn cảnh') || lower.includes('rộng') || detectedBackground) {
    suggestedCamera = actionSequence.length > 2 ? 'tracking' : 'wide';
  }
  if (lower.includes('chạy') || lower.includes('bước vào')) {
    suggestedCamera = 'pan';
  }

  let suggestedLighting: SceneLightingConfig['mood'] = 'daylight';
  if (lower.includes('đêm') || lower.includes('tối') || lower.includes('trăng')) {
    suggestedLighting = 'night';
  } else if (lower.includes('hoàng hôn') || lower.includes('chiều') || lower.includes('ấm áp')) {
    suggestedLighting = 'sunset';
  } else if (lower.includes('sợ') || lower.includes('bí ẩn')) {
    suggestedLighting = 'dramatic';
  }

  const dialogueDuration = dialogues.reduce((acc, d) => acc + Math.max(2.2, d.text.length * 0.09), 0);
  const estimatedDuration = Math.max(4, Math.ceil(Math.max(cursorTime, dialogueDuration)));

  return {
    sceneDescription: trimmed,
    detectedCharacters,
    detectedExpressions,
    detectedPoses,
    actionSequence,
    detectedBackground,
    detectedProps,
    dialogues,
    suggestedSfx,
    suggestedCamera,
    suggestedLighting,
    estimatedDuration,
    missingWarnings,
  };
}

export function splitScriptIntoSceneDrafts(
  scriptRaw: string,
): Array<{ name: string; description: string; dialogue: string }> {
  const lines = scriptRaw.replace(/\r\n/g, '\n').split('\n');
  const drafts: Array<{ name: string; description: string; dialogue: string }> = [];

  const headerRegex =
    /^(?:cảnh|phân cảnh|scene|chương|act)\s*\d*[:.\-\s]*.*$/i;
  const separatorRegex = /^---+$|^===+$/;

  let currentName = 'Phân cảnh 1';
  let descLines: string[] = [];
  let dlgLines: string[] = [];

  const flush = () => {
    const desc = descLines.join(' ').trim();
    const dlg = dlgLines.join('\n').trim();
    if (desc || dlg) {
      drafts.push({
        name: currentName,
        description: desc || dlg,
        dialogue: dlg,
      });
    }
    descLines = [];
    dlgLines = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (separatorRegex.test(line)) {
      flush();
      currentName = `Phân cảnh ${drafts.length + 1}`;
      continue;
    }

    if (headerRegex.test(line)) {
      if (descLines.length > 0 || dlgLines.length > 0) {
        flush();
      }
      currentName = line;
      continue;
    }

    // Check dialogue line: "Name: text" or quoted speech
    if (/^[^:]{1,28}:\s+.+/.test(line) || /^["“].+["”]$/.test(line)) {
      dlgLines.push(line);
      descLines.push(line);
    } else {
      descLines.push(line);
    }
  }
  flush();

  if (drafts.length === 0 && scriptRaw.trim()) {
    drafts.push({
      name: 'Phân cảnh 1',
      description: scriptRaw.trim(),
      dialogue: '',
    });
  }

  return drafts;
}
