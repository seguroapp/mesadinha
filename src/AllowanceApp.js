import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CHILDREN, INITIAL_SETTINGS, RULES, STORAGE_KEY } from './data/defaultRules';
import {
  buildInitialEntries,
  calculateChildTotals,
  formatCurrency,
  mergeEntries,
  parseMoneyInput,
} from './utils/calculations';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'desconto', label: 'Descontos' },
  { id: 'acrescimo', label: 'Acrescimos' },
];

const LEGACY_CHILD_IDS = ['natalia', 'livia'];

function normalizeChildren(savedChildren) {
  return CHILDREN.map((child, index) => ({
    id: child.id,
    name: savedChildren?.[index]?.name || '',
  }));
}

function normalizeSettings(savedSettings) {
  return {
    monthLabel: savedSettings?.monthLabel || INITIAL_SETTINGS.monthLabel,
    baseAmount: String(savedSettings?.baseAmount || INITIAL_SETTINGS.baseAmount),
    paymentDay: String(savedSettings?.paymentDay || INITIAL_SETTINGS.paymentDay),
    setupCompleted: Boolean(savedSettings?.setupCompleted),
    children: normalizeChildren(savedSettings?.children),
  };
}

function normalizeRules(savedRules) {
  if (!Array.isArray(savedRules) || !savedRules.length) {
    return RULES;
  }

  return RULES.map((defaultRule) => {
    const savedRule = savedRules.find((rule) => rule.id === defaultRule.id);

    if (!savedRule) {
      return defaultRule;
    }

    return {
      ...defaultRule,
      amount: Number.isFinite(savedRule.amount) ? savedRule.amount : defaultRule.amount,
    };
  });
}

function normalizeEntries(savedEntries, children, rules) {
  const nextEntries = buildInitialEntries(children, rules);

  children.forEach((child, index) => {
    const existingEntries =
      savedEntries?.[child.id] ||
      savedEntries?.[LEGACY_CHILD_IDS[index]] ||
      {};

    rules.forEach((rule) => {
      nextEntries[child.id][rule.id] = existingEntries[rule.id] || 0;
    });
  });

  return nextEntries;
}

function formatAmountInput(rule) {
  return Math.abs(rule.amount).toFixed(2).replace('.', ',');
}

export default function AllowanceApp() {
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [rules, setRules] = useState(RULES);
  const [entries, setEntries] = useState(buildInitialEntries(INITIAL_SETTINGS.children, RULES));
  const [activeFilter, setActiveFilter] = useState('all');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    async function loadState() {
      try {
        const savedState = await AsyncStorage.getItem(STORAGE_KEY);

        if (savedState) {
          const parsed = JSON.parse(savedState);
          const nextSettings = normalizeSettings(parsed.settings);
          const nextRules = normalizeRules(parsed.rules);

          setSettings(nextSettings);
          setRules(nextRules);
          setEntries(normalizeEntries(parsed.entries, nextSettings.children, nextRules));
        }
      } catch (error) {
        console.warn('Nao foi possivel carregar os dados.', error);
      } finally {
        setIsHydrated(true);
      }
    }

    loadState();
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ settings, rules, entries })
      ).catch((error) => {
        console.warn('Nao foi possivel salvar os dados.', error);
      });
    }, 350);

    return () => clearTimeout(saveTimeout);
  }, [entries, isHydrated, rules, settings]);

  const filteredRules = useMemo(() => {
    if (activeFilter === 'all') {
      return rules;
    }

    return rules.filter((rule) => rule.category === activeFilter);
  }, [activeFilter, rules]);

  const totalsByChild = useMemo(() => {
    return settings.children.reduce((accumulator, child) => {
      accumulator[child.id] = calculateChildTotals(
        Number(settings.baseAmount) || 0,
        rules,
        entries[child.id] || {}
      );
      return accumulator;
    }, {});
  }, [entries, rules, settings.baseAmount, settings.children]);

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateChildName(childId, value) {
    setSettings((current) => ({
      ...current,
      children: current.children.map((child) =>
        child.id === childId ? { ...child, name: value } : child
      ),
    }));
  }

  function updateRuleAmount(ruleId, value) {
    const normalizedValue = Number(parseMoneyInput(value));

    setRules((current) =>
      current.map((rule) => {
        if (rule.id !== ruleId) {
          return rule;
        }

        if (!Number.isFinite(normalizedValue)) {
          return { ...rule, amount: 0 };
        }

        const absoluteValue = Math.abs(normalizedValue);

        return {
          ...rule,
          amount: rule.category === 'desconto' ? -absoluteValue : absoluteValue,
        };
      })
    );
  }

  function changeCount(childId, ruleId, nextValue) {
    setEntries((current) => ({
      ...current,
      [childId]: {
        ...current[childId],
        [ruleId]: Math.max(0, nextValue),
      },
    }));
  }

  function resetMonth() {
    Alert.alert('Limpar lancamentos', 'Deseja zerar todas as tarefas do mes?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Zerar',
        style: 'destructive',
        onPress: () => setEntries(buildInitialEntries(settings.children, rules)),
      },
    ]);
  }

  function confirmSetup() {
    const hasNames = settings.children.every((child) => child.name.trim());
    const hasBaseAmount = Number(parseMoneyInput(settings.baseAmount)) > 0;

    if (!hasNames) {
      Alert.alert('Faltam nomes', 'Preencha o nome de todas as pessoas.');
      return;
    }

    if (!hasBaseAmount) {
      Alert.alert('Valor invalido', 'Informe o valor total a receber.');
      return;
    }

    setSettings((current) => ({
      ...current,
      baseAmount: parseMoneyInput(current.baseAmount),
      setupCompleted: true,
    }));
    setEntries((current) => mergeEntries(current, settings.children, rules));
  }

  if (!settings.setupCompleted) {
    return (
      <ScrollView contentContainerStyle={styles.content} style={styles.container}>
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>Primeiro acesso</Text>
          <Text style={styles.title}>Quem vai usar?</Text>
          <Text style={styles.subtitle}>
            Informe os nomes das pessoas e o valor total que cada uma pode receber no mes.
          </Text>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionTitle}>Cadastro inicial</Text>
          {settings.children.map((child, index) => (
            <View key={child.id} style={styles.inputBlockWide}>
              <Text style={styles.inputLabel}>Nome da pessoa {index + 1}</Text>
              <TextInput
                onChangeText={(value) => updateChildName(child.id, value)}
                placeholder={`Pessoa ${index + 1}`}
                placeholderTextColor="#957c68"
                style={styles.input}
                value={child.name}
              />
            </View>
          ))}

          <View style={styles.inputBlockWide}>
            <Text style={styles.inputLabel}>Valor total a receber</Text>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={(value) => updateSetting('baseAmount', parseMoneyInput(value))}
              placeholder="150,00"
              placeholderTextColor="#957c68"
              style={styles.input}
              value={settings.baseAmount}
            />
          </View>

          <Pressable onPress={confirmSetup} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Entrar no app</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.eyebrow}>Controle familiar</Text>
        <Text style={styles.title}>Regras da mesada</Text>
        <Text style={styles.subtitle}>
          Lance descontos e acrescimos por tarefa, acompanhe o saldo do mes e mantenha tudo salvo no celular.
        </Text>
      </View>

      <View style={styles.settingsCard}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.sectionTitle}>Configuracao do mes</Text>
          <Pressable onPress={resetMonth} style={styles.resetButton}>
            <Text style={styles.resetButtonText}>Zerar mes</Text>
          </Pressable>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputBlockWide}>
            <Text style={styles.inputLabel}>Mes</Text>
            <TextInput
              onChangeText={(value) => updateSetting('monthLabel', value)}
              placeholder="Marco / Abril"
              placeholderTextColor="#957c68"
              style={styles.input}
              value={settings.monthLabel}
            />
          </View>
          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>Pagamento</Text>
            <TextInput
              keyboardType="number-pad"
              onChangeText={(value) => updateSetting('paymentDay', value)}
              placeholder="20"
              placeholderTextColor="#957c68"
              style={styles.input}
              value={settings.paymentDay}
            />
          </View>
        </View>

        {settings.children.map((child, index) => (
          <View key={child.id} style={styles.inputBlockWide}>
            <Text style={styles.inputLabel}>Nome da pessoa {index + 1}</Text>
            <TextInput
              onChangeText={(value) => updateChildName(child.id, value)}
              placeholder={`Pessoa ${index + 1}`}
              placeholderTextColor="#957c68"
              style={styles.input}
              value={child.name}
            />
          </View>
        ))}

        <View style={styles.inputRow}>
          <View style={styles.inputBlockWide}>
            <Text style={styles.inputLabel}>Valor total a receber</Text>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={(value) => updateSetting('baseAmount', parseMoneyInput(value))}
              placeholder="150,00"
              placeholderTextColor="#957c68"
              style={styles.input}
              value={settings.baseAmount}
            />
          </View>
          <View style={styles.infoBadge}>
            <Text style={styles.infoBadgeLabel}>Dia</Text>
            <Text style={styles.infoBadgeValue}>{settings.paymentDay || '--'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.summaryGrid}>
        {settings.children.map((child) => {
          const totals = totalsByChild[child.id];

          return (
            <View key={child.id} style={styles.summaryCard}>
              <Text style={styles.summaryName}>{child.name || 'Sem nome'}</Text>
              <Text style={styles.summaryAmount}>{formatCurrency(totals.finalAmount)}</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Descontos</Text>
                <Text style={styles.summaryValueNegative}>-{formatCurrency(totals.discounts)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Acrescimos</Text>
                <Text style={styles.summaryValuePositive}>+{formatCurrency(totals.bonuses)}</Text>
              </View>
              <Text style={styles.summaryFootnote}>
                Base {formatCurrency(Number(settings.baseAmount) || 0)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((filter) => {
          const isActive = filter.id === activeFilter;
          return (
            <Pressable
              key={filter.id}
              onPress={() => setActiveFilter(filter.id)}
              style={[styles.filterButton, isActive && styles.filterButtonActive]}
            >
              <Text style={[styles.filterButtonText, isActive && styles.filterButtonTextActive]}>
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.rulesCard}>
        <View style={styles.rulesHeader}>
          <Text style={styles.sectionTitle}>Lancamentos</Text>
          <Text style={styles.rulesHeaderHint}>{settings.monthLabel || 'Mes atual'}</Text>
        </View>
        {filteredRules.map((rule) => (
          <View key={rule.id} style={styles.ruleCard}>
            <View style={styles.ruleTopRow}>
              <Text style={styles.ruleTitle}>{rule.title}</Text>
              <View style={styles.ruleValueEditor}>
                <Text style={styles.inputLabel}>Valor da acao</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  onChangeText={(value) => updateRuleAmount(rule.id, value)}
                  placeholder="0,00"
                  placeholderTextColor="#957c68"
                  style={styles.ruleValueInput}
                  value={formatAmountInput(rule)}
                />
              </View>
            </View>

            <View
              style={[
                styles.amountBadge,
                rule.amount < 0 ? styles.amountBadgeNegative : styles.amountBadgePositive,
              ]}
            >
              <Text
                style={[
                  styles.amountBadgeText,
                  rule.amount < 0 ? styles.amountBadgeTextNegative : styles.amountBadgeTextPositive,
                ]}
              >
                {rule.amount < 0 ? '-' : '+'}
                {formatCurrency(Math.abs(rule.amount))}
              </Text>
            </View>

            {settings.children.map((child) => {
              const count = entries[child.id]?.[rule.id] || 0;
              return (
                <View key={child.id} style={styles.childActionRow}>
                  <Text style={styles.childName}>{child.name || 'Sem nome'}</Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() => changeCount(child.id, rule.id, count - 1)}
                      style={styles.stepperButton}
                    >
                      <Text style={styles.stepperButtonText}>-</Text>
                    </Pressable>
                    <View style={styles.counterBox}>
                      <Text style={styles.counterText}>{count}</Text>
                    </View>
                    <Pressable
                      onPress={() => changeCount(child.id, rule.id, count + 1)}
                      style={[styles.stepperButton, styles.stepperButtonAccent]}
                    >
                      <Text style={[styles.stepperButtonText, styles.stepperButtonAccentText]}>+</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6efe5',
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 36,
    paddingTop: 12,
    gap: 18,
  },
  heroCard: {
    backgroundColor: '#243447',
    borderRadius: 28,
    padding: 22,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  eyebrow: {
    color: '#f7c98e',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    color: '#fff7ed',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    color: '#d9e2ec',
    fontSize: 15,
    lineHeight: 22,
  },
  settingsCard: {
    backgroundColor: '#fffaf4',
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#2f2a25',
    fontSize: 20,
    fontWeight: '700',
  },
  resetButton: {
    backgroundColor: '#ffe4d6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  resetButtonText: {
    color: '#9b3d1d',
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#243447',
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryButtonText: {
    color: '#fff7ed',
    fontSize: 16,
    fontWeight: '800',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-end',
  },
  inputBlockWide: {
    flex: 1,
    gap: 8,
  },
  inputBlock: {
    width: 92,
    gap: 8,
  },
  inputLabel: {
    color: '#6c5c51',
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#f4ebdf',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#2f2a25',
    fontSize: 15,
    fontWeight: '600',
  },
  infoBadge: {
    width: 92,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: '#243447',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  infoBadgeLabel: {
    color: '#d9e2ec',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoBadgeValue: {
    color: '#fff7ed',
    fontSize: 22,
    fontWeight: '800',
  },
  summaryGrid: {
    gap: 12,
  },
  summaryCard: {
    backgroundColor: '#fffaf4',
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  summaryName: {
    color: '#6c5c51',
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryAmount: {
    color: '#1c6b56',
    fontSize: 30,
    fontWeight: '800',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: '#6c5c51',
    fontSize: 14,
  },
  summaryValueNegative: {
    color: '#a63d40',
    fontWeight: '700',
  },
  summaryValuePositive: {
    color: '#1c6b56',
    fontWeight: '700',
  },
  summaryFootnote: {
    color: '#957c68',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterButton: {
    flex: 1,
    backgroundColor: '#eadfce',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#243447',
  },
  filterButtonText: {
    color: '#5e5246',
    fontWeight: '700',
  },
  filterButtonTextActive: {
    color: '#fff7ed',
  },
  rulesCard: {
    backgroundColor: '#fffaf4',
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  rulesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rulesHeaderHint: {
    color: '#957c68',
    fontWeight: '600',
  },
  ruleCard: {
    backgroundColor: '#f4ebdf',
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  ruleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  ruleTitle: {
    flex: 1,
    color: '#2f2a25',
    fontSize: 16,
    fontWeight: '700',
  },
  ruleValueEditor: {
    width: 110,
    gap: 6,
  },
  ruleValueInput: {
    backgroundColor: '#fffaf4',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: '#2f2a25',
    fontSize: 14,
    fontWeight: '700',
  },
  amountBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  amountBadgeNegative: {
    backgroundColor: '#ffe4d6',
  },
  amountBadgePositive: {
    backgroundColor: '#dbf4e8',
  },
  amountBadgeText: {
    fontWeight: '800',
  },
  amountBadgeTextNegative: {
    color: '#9b3d1d',
  },
  amountBadgeTextPositive: {
    color: '#1c6b56',
  },
  childActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  childName: {
    color: '#5e5246',
    fontSize: 14,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#e0d2bd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonAccent: {
    backgroundColor: '#243447',
  },
  stepperButtonText: {
    color: '#5e5246',
    fontSize: 22,
    fontWeight: '700',
    marginTop: -2,
  },
  stepperButtonAccentText: {
    color: '#fff7ed',
  },
  counterBox: {
    minWidth: 52,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#fffaf4',
    alignItems: 'center',
  },
  counterText: {
    color: '#2f2a25',
    fontSize: 16,
    fontWeight: '800',
  },
});