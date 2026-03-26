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
} from './utils/calculations';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'desconto', label: 'Descontos' },
  { id: 'acrescimo', label: 'Acrescimos' },
];

const EMPTY_ENTRIES = buildInitialEntries(CHILDREN, RULES);

export default function AllowanceApp() {
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [entries, setEntries] = useState(EMPTY_ENTRIES);
  const [activeFilter, setActiveFilter] = useState('all');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    async function loadState() {
      try {
        const savedState = await AsyncStorage.getItem(STORAGE_KEY);

        if (savedState) {
          const parsed = JSON.parse(savedState);
          setSettings(parsed.settings || INITIAL_SETTINGS);
          setEntries(parsed.entries || EMPTY_ENTRIES);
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
        JSON.stringify({ settings, entries })
      ).catch((error) => {
        console.warn('Nao foi possivel salvar os dados.', error);
      });
    }, 350);

    return () => clearTimeout(saveTimeout);
  }, [entries, isHydrated, settings]);

  const filteredRules = useMemo(() => {
    if (activeFilter === 'all') {
      return RULES;
    }

    return RULES.filter((rule) => rule.category === activeFilter);
  }, [activeFilter]);

  const totalsByChild = useMemo(() => {
    return CHILDREN.reduce((accumulator, child) => {
      accumulator[child.id] = calculateChildTotals(
        Number(settings.baseAmount) || 0,
        RULES,
        entries[child.id] || {}
      );
      return accumulator;
    }, {});
  }, [entries, settings.baseAmount]);

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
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
        onPress: () => setEntries(buildInitialEntries(CHILDREN, RULES)),
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.eyebrow}>Controle familiar</Text>
        <Text style={styles.title}>Regras da mesada</Text>
        <Text style={styles.subtitle}>
          Lance descontos e acrescimos por tarefa, acompanhe o saldo do mes e
          mantenha tudo salvo no celular.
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
        <View style={styles.inputRow}>
          <View style={styles.inputBlockWide}>
            <Text style={styles.inputLabel}>Valor base da mesada</Text>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={(value) => updateSetting('baseAmount', value.replace(',', '.'))}
              placeholder="15.00"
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
        {CHILDREN.map((child) => {
          const totals = totalsByChild[child.id];

          return (
            <View key={child.id} style={styles.summaryCard}>
              <Text style={styles.summaryName}>{child.name}</Text>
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
            </View>

            {CHILDREN.map((child) => {
              const count = entries[child.id]?.[rule.id] || 0;
              return (
                <View key={child.id} style={styles.childActionRow}>
                  <Text style={styles.childName}>{child.name}</Text>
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
  amountBadge: {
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
