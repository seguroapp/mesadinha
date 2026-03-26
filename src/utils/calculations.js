export function formatCurrency(value) {
  const normalizedValue = Number.isFinite(value) ? value : 0;
  const absoluteValue = Math.abs(normalizedValue);
  const fixedValue = absoluteValue.toFixed(2).replace('.', ',');

  return `${fixedValue} €`;
}

export function buildInitialEntries(children, rules) {
  return children.reduce((childAccumulator, child) => {
    childAccumulator[child.id] = rules.reduce((ruleAccumulator, rule) => {
      ruleAccumulator[rule.id] = 0;
      return ruleAccumulator;
    }, {});

    return childAccumulator;
  }, {});
}

export function calculateChildTotals(baseAmount, rules, childEntries) {
  const totals = rules.reduce(
    (accumulator, rule) => {
      const occurrences = childEntries[rule.id] || 0;
      const totalForRule = occurrences * rule.amount;

      if (rule.amount < 0) {
        accumulator.discounts += Math.abs(totalForRule);
      } else {
        accumulator.bonuses += totalForRule;
      }

      accumulator.balance += totalForRule;
      return accumulator;
    },
    { discounts: 0, bonuses: 0, balance: 0 }
  );

  return {
    discounts: totals.discounts,
    bonuses: totals.bonuses,
    finalAmount: Number(baseAmount) + totals.balance,
  };
}
