/**
 * 牌九"斗牛"游戏核心逻辑 - JavaScript 版本
 * 
 * 规则说明：
 * - 牌组：1, 2, 3, 4, 5, 6, 7, 8, 9, 鬼(10)
 * - 特殊牌型优先级：炸弹 > 四带一 > 普通牛点
 * - 炸弹：5 张牌完全相同
 * - 四带一：4 张牌相同，1 张不同
 * - 普通牛点：3 张凑成 10/20/30 点，剩余 2 张相加的个位数为"牛点"
 * - 如果 3 张牌无法凑成 10/20/30，则为"无牛"
 * - 牌点计算：1-9 为本身，鬼牌 = 10 (计算时取个位数 0)
 */

class PaiGowBull {
    constructor() {
        this.ranks = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '鬼'];
    }

    /**
     * 获取牌的点数值
     * @param {string} card 牌的表示
     * @returns {number} 点数值 (0-9)
     */
    getCardValue(card) {
        if (card === '鬼') return 0; // 10点在斗牛中计为0
        return parseInt(card);
    }

    /**
     * 获取牌的显示点数 (1-10)
     */
    getDisplayValue(card) {
        if (card === '鬼') return 10;
        return parseInt(card);
    }

    /**
     * 检查是否为炸弹（5张牌完全相同）
     * @param {array} cards 5张牌
     * @returns {boolean}
     */
    isBomb(cards) {
        if (cards.length !== 5) return false;
        const first = cards[0];
        return cards.every(card => card === first);
    }

    /**
     * 检查是否为四带一（4张牌相同）
     * @param {array} cards 5张牌
     * @returns {object|false} 返回 {same_card, different_card} 或 false
     */
    isFourOfAKind(cards) {
        if (cards.length !== 5) return false;

        const cardCounts = {};
        cards.forEach(card => {
            cardCounts[card] = (cardCounts[card] || 0) + 1;
        });

        for (const [card, count] of Object.entries(cardCounts)) {
            if (count === 4) {
                const differentCard = Object.keys(cardCounts).find(c => cardCounts[c] === 1);
                return {
                    same_card: card,
                    different_card: differentCard
                };
            }
        }
        return false;
    }

    /**
     * 计算 5 张牌的"斗牛"结果
     * 优先级：炸弹 > 四带一 > 牛牛金刚 > 普通牛点
     */
    calculateFiveCards(cards) {
        if (cards.length !== 5) return { error: '必须选择 5 张牌' };

        // 检查炸弹
        if (this.isBomb(cards)) {
            return {
                status: 'bomb',
                card: cards[0],
                cards: cards
            };
        }

        // 检查四带一
        const fourOfAKindResult = this.isFourOfAKind(cards);
        if (fourOfAKindResult !== false) {
            return {
                status: 'four_of_a_kind',
                same_card: fourOfAKindResult.same_card,
                different_card: fourOfAKindResult.different_card,
                cards: cards
            };
        }

        // 普通牛点判断
        const values = cards.map(card => this.getCardValue(card));
        const validCombinations = [];

        for (let i = 0; i < 5; i++) {
            for (let j = i + 1; j < 5; j++) {
                for (let k = j + 1; k < 5; k++) {
                    const sum = (values[i] + values[j] + values[k]) % 10;

                    if (sum === 0) {
                        const remaining = [];
                        for (let m = 0; m < 5; m++) {
                            if (m !== i && m !== j && m !== k) remaining.push(m);
                        }

                        const bullPoint = (values[remaining[0]] + values[remaining[1]]) % 10;
                        
                        // 检查是否为牛牛金刚（两张都是鬼牌，即10点）
                        const isGoldenBull = cards[remaining[0]] === '鬼' && cards[remaining[1]] === '鬼';
                        
                        validCombinations.push({
                            three_cards: [cards[i], cards[j], cards[k]],
                            two_cards: [cards[remaining[0]], cards[remaining[1]]],
                            bull_point: bullPoint === 0 ? 10 : bullPoint,
                            is_golden_bull: isGoldenBull
                        });
                    }
                }
            }
        }

        if (validCombinations.length === 0) {
            return { status: 'no_bull', cards: cards };
        }

        // 优先级排序：牛牛金刚 > 普通牛点（按点数降序）
        validCombinations.sort((a, b) => {
            if (a.is_golden_bull && !b.is_golden_bull) return -1;
            if (!a.is_golden_bull && b.is_golden_bull) return 1;
            return b.bull_point - a.bull_point;
        });

        // 如果最优组合是牛牛金刚，返回特殊状态
        if (validCombinations[0].is_golden_bull) {
            return {
                status: 'golden_bull',
                best: validCombinations[0],
                all: validCombinations
            };
        }

        return {
            status: 'has_bull',
            best: validCombinations[0],
            all: validCombinations
        };
    }

    /**
     * 根据已知牌预测可能的结果（支持 3 或 4 张输入）
     * @param {array} knownCards 已知牌（3 或 4 张）
     * @returns {object} 概率分布结果
     */
    predictFromCards(knownCards) {
        const knownCount = knownCards.length;
        if (knownCount < 3 || knownCount > 4) {
            return { error: '必须选择 3 或 4 张牌' };
        }

        // 需要从剩余牌堆中补充的牌数
        const needMore = 5 - knownCount;

        // 模拟剩余牌堆：每种牌有 4 张
        let fullDeck = [];
        this.ranks.forEach(rank => {
            for (let i = 0; i < 4; i++) {
                fullDeck.push(rank);
            }
        });

        // 移除已知牌
        let remainingDeck = [...fullDeck];
        knownCards.forEach(card => {
            const idx = remainingDeck.indexOf(card);
            if (idx !== -1) remainingDeck.splice(idx, 1);
        });

        // 统计各类牌型的出现次数
        let bombCount = 0;
        let fourOfAKindCount = 0;
        let goldenBullCount = 0;
        const bullPointCounts = {};
        const neededCardsForPoint = {};
        let totalSimulations = 0;
        const deckSize = remainingDeck.length;

        // 初始化计数器
        for (let i = 0; i <= 10; i++) {
            bullPointCounts[i] = 0;
            neededCardsForPoint[i] = [];
        }

        if (needMore === 2) {
            // 传入 3 张：遍历剩余牌堆中所有 2 张组合 C(n,2)
            for (let i = 0; i < deckSize; i++) {
                for (let j = i + 1; j < deckSize; j++) {
                    const fiveCards = [...knownCards, remainingDeck[i], remainingDeck[j]];
                    const res = this.calculateFiveCards(fiveCards);

                    if (res.status === 'bomb') {
                        bombCount++;
                    } else if (res.status === 'four_of_a_kind') {
                        fourOfAKindCount++;
                    } else if (res.status === 'golden_bull') {
                        goldenBullCount++;
                    } else if (res.status === 'has_bull') {
                        bullPointCounts[res.best.bull_point]++;
                    } else {
                        bullPointCounts[0]++;
                    }
                    totalSimulations++;
                }
            }
        } else {
            // 传入 4 张：遍历剩余牌堆中每一张（单张循环）
            for (let i = 0; i < deckSize; i++) {
                const lastCard = remainingDeck[i];
                const fiveCards = [...knownCards, lastCard];
                const res = this.calculateFiveCards(fiveCards);

                if (res.status === 'bomb') {
                    bombCount++;
                } else if (res.status === 'four_of_a_kind') {
                    fourOfAKindCount++;
                } else if (res.status === 'golden_bull') {
                    goldenBullCount++;
                } else if (res.status === 'has_bull') {
                    const point = res.best.bull_point;
                    bullPointCounts[point]++;
                    // 记录达成该牛点所需的牌
                    if (!neededCardsForPoint[point].includes(lastCard)) {
                        neededCardsForPoint[point].push(lastCard);
                    }
                } else {
                    bullPointCounts[0]++;
                    // 记录达成无牛所需的牌
                    if (!neededCardsForPoint[0].includes(lastCard)) {
                        neededCardsForPoint[0].push(lastCard);
                    }
                }
                totalSimulations++;
            }
        }

        const probabilities = {};
        if (totalSimulations > 0) {
            // 优先添加特殊牌型
            if (bombCount > 0) {
                probabilities['bomb'] = {
                    count: bombCount,
                    prob: parseFloat(((bombCount / totalSimulations) * 100).toFixed(1))
                };
            }
            if (fourOfAKindCount > 0) {
                probabilities['four_of_a_kind'] = {
                    count: fourOfAKindCount,
                    prob: parseFloat(((fourOfAKindCount / totalSimulations) * 100).toFixed(1))
                };
            }
            if (goldenBullCount > 0) {
                probabilities['golden_bull'] = {
                    count: goldenBullCount,
                    prob: parseFloat(((goldenBullCount / totalSimulations) * 100).toFixed(1))
                };
            }

            // 再添加普通牛点
            for (let point = 0; point <= 10; point++) {
                if (bullPointCounts[point] > 0) {
                    probabilities[point] = {
                        count: bullPointCounts[point],
                        prob: parseFloat(((bullPointCounts[point] / totalSimulations) * 100).toFixed(1))
                    };
                    // 如果是 4 张牌输入，添加所需牌的信息
                    if (needMore === 1) {
                        probabilities[point]['needed_cards'] = neededCardsForPoint[point];
                    }
                }
            }
        }

        return {
            status: 'prediction',
            input_count: knownCount,
            total: totalSimulations,
            probabilities: probabilities
        };
    }

    getRanks() {
        return this.ranks;
    }
}

// 创建全局实例
const paigow = new PaiGowBull();
