// Reviewed TCL item → FBS group links from config/trade.yaml (food_balances.products).
// They also apply when a public release omits the separate TM bilateral matrix.
export const FBS_GROUP_BY_TRADE_ITEM: Readonly<Record<string, string>> = {
  '15': '2511',
  '56': '2514',
  '27': '2807',
  '31': '2807',
  '236': '2555',
  '162': '2542',
  '257': '2577',
  '661': '2633',
  '656': '2630',
  '870': '2731',
};

export const fbsGroupForTradeItem = (item: string): string | null => FBS_GROUP_BY_TRADE_ITEM[item] ?? null;

export const tradeItemsForFbsGroup = (group: string): string[] =>
  Object.entries(FBS_GROUP_BY_TRADE_ITEM).flatMap(([item, mapped]) => (mapped === group ? [item] : []));
