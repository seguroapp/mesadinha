export function formatCurrency(value) {
  const normalizedValue = Number.isFinite(value) ? value : 0;
  const absoluteValue = Math.abs(normalizedValue);
  const fixedValue = absoluteValue.toFixed(2).replace('.', ',');

  return `R$ ${fixedValue}`;
}

export function parseMoneyInput(value) {
  return value.replace(/[^\d,.-]/g, '').replace(',', '.');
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

export function mergeEntries(existingEntries, children, rules) {
  const nextEntries = buildInitialEntries(children, rules);

  children.forEach((child) => {
    const childEntries = existingEntries[child.id] || {};

    rules.forEach((rule) => {
      nextEntries[child.id][rule.id] = childEntries[rule.id] || 0;
    });
  });

  return nextEntries;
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
