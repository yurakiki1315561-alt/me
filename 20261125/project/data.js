/*
 * data.js — 소재 데이터. 새 소재는 이 배열에 객체만 추가하면 됩니다.
 * thresholds: value 이상이면 해당 단계. level: "safe" | "caution" | "danger"
 * "danger" 단계에 도달하면 입력이 멈추고 경고 모달이 뜹니다.
 * animation: script.js의 MODEL_BUILDERS 키 (apple | nutmeg | water)
 * perAction: 버튼 1회당 증가량 / decayPerSecond: 초당 감소량(선택)
 * convert(value): 게이지 옆 보조 표시(선택)
 */
window.MATERIALS = [
  {
    id: "apple",
    name: "사과 (사과씨)",
    emoji: "🍎",
    verb: "씨까지 씹어 먹기",
    unit: "개",
    unitLabel: "씹은 씨 개수",
    perAction: 8, // 사과 1개 ≈ 씨 5~10개
    actionLabel: "사과 1개",
    maxValue: 200,
    animation: "apple",
    convert: function (v) {
      // 추정: 씨 1개당 시안화수소 약 0.4mg (품종·크기에 따라 큰 차이)
      return "추정 시안화물 ≈ " + (v * 0.4).toFixed(0) + " mg";
    },
    thresholds: [
      { value: 0, level: "safe", label: "안전", symptom: "사과 몇 개의 씨는 대부분 그대로 배출돼요." },
      { value: 40, level: "caution", label: "주의", symptom: "씹은 씨가 많아지면 두통·어지러움·메스꺼움이 생길 수 있어요." },
      { value: 150, level: "danger", label: "위험", symptom: "호흡 곤란·의식 저하 등 시안화물 중독 위험 구간이에요." }
    ],
    explanation:
      "사과씨에는 아미그달린이 들어 있어요. 씨를 통째로 삼키면 단단한 껍질 덕분에 대부분 그대로 배출되지만, 씹어서 부수면 효소에 의해 분해되며 시안화수소(청산)가 생겨요. 시안화물은 세포가 산소를 쓰지 못하게 막아 두통, 어지러움, 호흡 곤란을 일으킬 수 있어요.",
    dangerDose:
      "성인 기준, 잘게 씹은 씨 약 150~200개 이상(시안화물 수십 mg 수준)부터 위험할 수 있다고 알려져 있어요. 대략적인 수치이며 체중·품종·개인차가 큽니다.",
    safeTip: "사과 한두 개를 먹으며 씨 몇 개를 삼키는 정도는 문제없어요. 씨를 일부러 모아서 갈거나 씹어 먹지만 않으면 됩니다.",
    sources: [
      "Bolarinwa IF et al. (2015) Amygdalin content of seeds, kernels and food products. Food Chemistry.",
      "EFSA (2016) Acute health risks related to the presence of cyanogenic glycosides in raw apricot kernels.",
      "ATSDR — Toxicological Profile for Cyanide"
    ]
  },
  {
    id: "nutmeg",
    name: "육두구 (넛맥)",
    emoji: "🥄",
    verb: "가루 1스푼 먹기",
    unit: "g",
    unitLabel: "누적 섭취량",
    perAction: 2, // 티스푼 1개 ≈ 2g
    actionLabel: "1스푼(약 2g)",
    maxValue: 15,
    animation: "nutmeg",
    thresholds: [
      { value: 0, level: "safe", label: "안전", symptom: "요리용 한 꼬집(0.1~0.3g)은 안전한 양이에요." },
      { value: 5, level: "caution", label: "주의", symptom: "메스꺼움, 어지러움, 입마름, 두근거림이 나타날 수 있어요." },
      { value: 10, level: "danger", label: "위험", symptom: "구토, 빈맥, 혼란 등 신경계 중독 증상이 길게 이어질 수 있어요." }
    ],
    explanation:
      "육두구에는 미리스티신 등의 성분이 들어 있어요. 많은 양을 먹으면 신경계에 작용해 어지러움, 구토, 빠른 심장 박동, 혼란 같은 중독 증상을 일으키고, 증상이 하루 이상 지속되며 매우 불쾌하고 힘들어요. 즐거운 경험이 아니라 응급실에 가야 하는 상황입니다.",
    dangerDose:
      "약 5g 이상부터 중독 증상 보고가 있고, 10g 이상에서는 심한 증상 위험이 커져요. 대략적인 수치이며 개인차가 있습니다.",
    safeTip: "음식에 향을 내는 한 꼬집(약 0.1~0.3g)이면 충분하고 안전해요.",
    sources: [
      "Ehrenpreis JE et al. (2014) Nutmeg poisonings: a retrospective review of 10 years experience. J Med Toxicol.",
      "Carstairs SD, Cantrell FL (2011) The spice of life: an analysis of nutmeg exposures in California. Clin Toxicol."
    ]
  },
  {
    id: "water",
    name: "물",
    emoji: "💧",
    verb: "물 한 컵 마시기",
    unit: "L",
    unitLabel: "단시간 내 섭취량",
    perAction: 0.25,
    actionLabel: "1컵(250mL)",
    maxValue: 4,
    animation: "water",
    // 시뮬레이션 시간: 실제 1초 = 2분. 신장은 시간당 약 0.8~1L를 배출.
    simMinutesPerSecond: 2,
    decayPerSecond: 0.8 / 30, // 시간당 0.8L → 실제 초당
    convert: function (v, simMinutes) {
      var m = Math.floor(simMinutes || 0);
      return "경과 시간 " + Math.floor(m / 60) + "시간 " + (m % 60) + "분 (시간이 지나면 게이지가 내려가요)";
    },
    thresholds: [
      { value: 0, level: "safe", label: "안전", symptom: "갈증에 맞춰 마시면 몸이 알아서 조절해요." },
      { value: 1.5, level: "caution", label: "주의", symptom: "신장이 처리하는 속도보다 빨라요. 배부름·메스꺼움이 생길 수 있어요." },
      { value: 3, level: "danger", label: "위험", symptom: "혈중 나트륨이 희석되어 두통, 구토, 혼란, 경련 위험이 있어요." }
    ],
    explanation:
      "신장은 시간당 약 0.8~1L 정도의 물만 내보낼 수 있어요. 짧은 시간에 그보다 훨씬 많이 마시면 혈액 속 나트륨이 묽어지는 저나트륨혈증이 생기고, 물이 뇌세포로 들어가 부종을 일으켜 두통, 구토, 경련까지 이어질 수 있어요. 양보다 '속도'가 중요합니다.",
    dangerDose:
      "건강한 성인도 몇 시간 안에 약 3~6L 이상을 한꺼번에 마시면 위험할 수 있어요. 대략적인 수치이며 체격·운동·건강 상태에 따라 개인차가 큽니다.",
    safeTip: "갈증을 느낄 때 나눠서 마시고, 오래 운동할 때는 전해질도 함께 보충하세요.",
    sources: [
      "Adrogué HJ, Madias NE (2000) Hyponatremia. N Engl J Med.",
      "Hew-Butler T et al. (2015) Statement of the 3rd International Exercise-Associated Hyponatremia Consensus. Clin J Sport Med."
    ]
  }
  // 확장 예시: { id: "kidneybean", name: "생 강낭콩", ..., animation: "apple" }
];
