export type DeckCard = {
    quantity: number;
    short_title?: string;
    type?: "item" | "trap" | "flip_heal" | "flip_draw" | "flip_support" | "stage";
    description?: string;
};

export const redDeck: Record<string, DeckCard> = {
    "BS8-005": { quantity: 4, description: "extra" },
    "BS8-006": { quantity: 3, short_title: "넛맷타이거" },
    "BS8-009": { quantity: 4, short_title: "버닝스파이스" },
    "BS8-010": { quantity: 3, short_title: "벨벳케이크맛" },
    "BS8-012": { quantity: 4, short_title: "석류 케이크" },
    "BS8-016": { quantity: 4, short_title: "초코 케이크" },
    "BS8-017": { quantity: 2, short_title: "케이크 괴물 군단" },
    "BS8-018": { quantity: 2, short_title: "케이크 늑대" },
    "BS8-021": { quantity: 1, type: "item", short_title: "소울 잼: 파괴의 빛" },
    "BS8-022": { quantity: 4, short_title: "케이크 들개의 왕관" },
    "BS3-017": { quantity: 3, short_title: "홀리베리" },
    "BS3-009": { quantity: 2, short_title: "와일드 베리" },
    "BS1-018": { quantity: 2, type: "flip_heal", short_title: "팝콘" },
    "ST1-013": { quantity: 4, type: "flip_draw", short_title: "탐험맛" },
    "ST1-004": { quantity: 4, type: "flip_heal", short_title: "당근맛" },
    "BS1-015": { quantity: 1, type: "flip_draw", short_title: "장미맛" },
    "BS3-004": { quantity: 1, type: "flip_draw", short_title: "로얄베리" },
    "BS2-007": { quantity: 2, type: "trap", short_title: "방망이" },
    "ST1-020": { quantity: 4, type: "trap", short_title: "반죽늪" },
    "BS3-019": { quantity: 4, type: "item", short_title: "소울 잼: 열정의 빛" },
    "BS2-006": { quantity: 2, type: "item", short_title: "글러브" },
    "BS1-026": { quantity: 4, type: "stage", short_title: "오아시스" }
};

export const greenDeck: Record<string, DeckCard> = {
    "BS8-069": { quantity: 4, short_title: "허잠산", description: "extra" },
    "BS8-059": { quantity: 4, short_title: "미스틱플라워" },
    "BS8-052": { quantity: 3, short_title: "구름해태맛" },
    "BS7-059": { quantity: 4, short_title: "초코드리즐" },
    "BS7-057": { quantity: 3, short_title: "아라모드" },
    "BS7-049": { quantity: 2, short_title: "딸기크레페" },
    "BS6-044": { quantity: 3, short_title: "괴도맛" },
    "BS4-049": { quantity: 2, short_title: "바람궁수" },
    "BS1-067": { quantity: 2, type: "flip_support", short_title: "츄러스맛" },
    "BS8-055": { quantity: 4, type: "flip_heal", short_title: "더덕꽃" },
    "BS8-063": { quantity: 4, type: "flip_draw", short_title: "수국맛" },
    "BS6-046": { quantity: 4, type: "flip_heal", short_title: "랑그드샤" },
    "BS1-055": { quantity: 2, type: "flip_draw", short_title: "단팥맛" },
    "BS3-069": { quantity: 3, type: "trap", short_title: "계승된 수호자" },
    "BS7-064": { quantity: 3, type: "trap", short_title: "풍차 돌리기" },
    "BS1-077": { quantity: 4, type: "trap", short_title: "잼파이" },
    "ST3-019": { quantity: 4, type: "trap", short_title: "휘핑" },
    "BS8-072": { quantity: 4, type: "item", short_title: "소울 잼: 허무의 빛" },
    "P-012": { quantity: 1, type: "item", short_title: "무당벌레" },
    "BS6-064": { quantity: 4, type: "stage", short_title: "부서진 중앙시계" }
};


