import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type Country = { id: string; name: any; code: string; flag_emoji: string };

export default function SubmitScreen() {
  const { user, token } = useAuth();
  const lang = user?.preferred_language || 'fr';
  const [step, setStep] = useState(0);
  const [countries, setCountries] = useState<Country[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [nameFr, setNameFr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [countryId, setCountryId] = useState('');
  const [category, setCategory] = useState('dish');
  const [descFr, setDescFr] = useState('');
  const [descEn, setDescEn] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [prepTime, setPrepTime] = useState('30');
  const [cookTime, setCookTime] = useState('30');
  const [servings, setServings] = useState('4');
  const [ingredients, setIngredients] = useState([{ name_fr: '', name_en: '', quantity: '', unit: '' }]);
  const [steps, setSteps] = useState([{ description_fr: '', description_en: '' }]);

  useEffect(() => {
    loadCountries();
  }, []);

  async function loadCountries() {
    try {
      const res = await fetch(`${API_URL}/api/countries`);
      const data = await res.json();
      setCountries(data.countries || []);
    } catch (e) { console.error(e); }
  }

  function getName(nameObj: any) {
    return nameObj?.[lang] || nameObj?.['fr'] || nameObj?.['en'] || '';
  }

  function addIngredient() {
    setIngredients([...ingredients, { name_fr: '', name_en: '', quantity: '', unit: '' }]);
  }

  function updateIngredient(index: number, field: string, value: string) {
    const updated = [...ingredients];
    (updated[index] as any)[field] = value;
    setIngredients(updated);
  }

  function removeIngredient(index: number) {
    if (ingredients.length > 1) setIngredients(ingredients.filter((_, i) => i !== index));
  }

  function addStep() {
    setSteps([...steps, { description_fr: '', description_en: '' }]);
  }

  function updateStep(index: number, field: string, value: string) {
    const updated = [...steps];
    (updated[index] as any)[field] = value;
    setSteps(updated);
  }

  function removeStep(index: number) {
    if (steps.length > 1) setSteps(steps.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!nameFr.trim() || !countryId) {
      Alert.alert('Erè', 'Tanpri ranpli non plat la ak peyi a.');
      return;
    }
    setSubmitting(true);
    try {
      const stepsWithOrder = steps.map((s, i) => ({ ...s, order: String(i + 1) }));
      const res = await fetch(`${API_URL}/api/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name_fr: nameFr, name_en: nameEn, country_id: countryId,
          category, description_fr: descFr, description_en: descEn,
          difficulty, prep_time: parseInt(prepTime) || 30,
          cook_time: parseInt(cookTime) || 30, servings: parseInt(servings) || 4,
          ingredients: ingredients.filter(i => i.name_fr.trim()),
          steps: stepsWithOrder.filter(s => s.description_fr.trim()),
        }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        Alert.alert('Erè', 'Pa kapab soumèt resèt la.');
      }
    } catch (e) {
      Alert.alert('Erè', 'Pwoblèm koneksyon.');
    }
    setSubmitting(false);
  }

  function resetForm() {
    setStep(0);
    setSubmitted(false);
    setNameFr(''); setNameEn(''); setCountryId(''); setCategory('dish');
    setDescFr(''); setDescEn(''); setDifficulty('medium');
    setPrepTime('30'); setCookTime('30'); setServings('4');
    setIngredients([{ name_fr: '', name_en: '', quantity: '', unit: '' }]);
    setSteps([{ description_fr: '', description_en: '' }]);
  }

  if (submitted) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark-circle" size={80} color={Colors.success} />
          </View>
          <Text style={styles.successTitle}>Resèt soumèt!</Text>
          <Text style={styles.successText}>Resèt ou a ap revize pa ekip nou an. Mèsi!</Text>
          <TouchableOpacity testID="submit-another-btn" style={styles.submitAnotherBtn} onPress={resetForm}>
            <Text style={styles.submitAnotherText}>Soumèt yon lòt resèt</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Soumèt Resèt</Text>
          <Text style={styles.stepIndicator}>Etap {step + 1}/3</Text>
        </View>

        {/* Progress bar */}
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${((step + 1) / 3) * 100}%` }]} />
        </View>

        <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <>
              <Text style={styles.stepTitle}>Enfòmasyon jeneral</Text>
              <Text style={styles.label}>Non plat la (Fransè) *</Text>
              <TextInput testID="submit-name-fr" style={styles.textInput} value={nameFr} onChangeText={setNameFr} placeholder="Ex: Griot de porc" placeholderTextColor={Colors.textSecondary} />
              <Text style={styles.label}>Non plat la (Anglè)</Text>
              <TextInput testID="submit-name-en" style={styles.textInput} value={nameEn} onChangeText={setNameEn} placeholder="Ex: Fried Pork" placeholderTextColor={Colors.textSecondary} />
              <Text style={styles.label}>Peyi *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
                {countries.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.pill, countryId === c.id && styles.pillActive]}
                    onPress={() => setCountryId(c.id)}
                  >
                    <Text style={styles.pillEmoji}>{c.flag_emoji}</Text>
                    <Text style={[styles.pillText, countryId === c.id && styles.pillTextActive]}>{getName(c.name)}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.label}>Kategori</Text>
              <View style={styles.rowPills}>
                {[{ k: 'dish', l: 'Plat' }, { k: 'drink', l: 'Bwason' }, { k: 'dessert', l: 'Desè' }].map((c) => (
                  <TouchableOpacity key={c.k} style={[styles.pill, category === c.k && styles.pillActive]} onPress={() => setCategory(c.k)}>
                    <Text style={[styles.pillText, category === c.k && styles.pillTextActive]}>{c.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Difikilte</Text>
              <View style={styles.rowPills}>
                {[{ k: 'easy', l: 'Fasil' }, { k: 'medium', l: 'Mwayen' }, { k: 'hard', l: 'Difisil' }].map((d) => (
                  <TouchableOpacity key={d.k} style={[styles.pill, difficulty === d.k && styles.pillActive]} onPress={() => setDifficulty(d.k)}>
                    <Text style={[styles.pillText, difficulty === d.k && styles.pillTextActive]}>{d.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.timeRow}>
                <View style={styles.timeField}>
                  <Text style={styles.label}>Preparasyon (min)</Text>
                  <TextInput style={styles.textInput} value={prepTime} onChangeText={setPrepTime} keyboardType="numeric" />
                </View>
                <View style={styles.timeField}>
                  <Text style={styles.label}>Kwison (min)</Text>
                  <TextInput style={styles.textInput} value={cookTime} onChangeText={setCookTime} keyboardType="numeric" />
                </View>
                <View style={styles.timeField}>
                  <Text style={styles.label}>Pòsyon</Text>
                  <TextInput style={styles.textInput} value={servings} onChangeText={setServings} keyboardType="numeric" />
                </View>
              </View>
              <Text style={styles.label}>Deskripsyon (Fransè)</Text>
              <TextInput style={[styles.textInput, styles.textArea]} value={descFr} onChangeText={setDescFr} multiline numberOfLines={3} placeholder="Dekri plat la..." placeholderTextColor={Colors.textSecondary} />
            </>
          )}

          {step === 1 && (
            <>
              <Text style={styles.stepTitle}>Engredyan yo</Text>
              {ingredients.map((ing, i) => (
                <View key={i} style={styles.ingredientRow}>
                  <View style={styles.ingredientFields}>
                    <TextInput style={[styles.textInput, { flex: 2 }]} value={ing.name_fr} onChangeText={(v) => updateIngredient(i, 'name_fr', v)} placeholder="Non (Fransè)" placeholderTextColor={Colors.textSecondary} />
                    <TextInput style={[styles.textInput, { flex: 1 }]} value={ing.quantity} onChangeText={(v) => updateIngredient(i, 'quantity', v)} placeholder="Kantite" placeholderTextColor={Colors.textSecondary} />
                    <TextInput style={[styles.textInput, { flex: 1 }]} value={ing.unit} onChangeText={(v) => updateIngredient(i, 'unit', v)} placeholder="Inite" placeholderTextColor={Colors.textSecondary} />
                  </View>
                  {ingredients.length > 1 && (
                    <TouchableOpacity onPress={() => removeIngredient(i)} style={styles.removeBtn}>
                      <Ionicons name="close-circle" size={24} color={Colors.error} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              <TouchableOpacity testID="add-ingredient-btn" style={styles.addBtn} onPress={addIngredient}>
                <Ionicons name="add-circle" size={20} color={Colors.primary} />
                <Text style={styles.addBtnText}>Ajoute engredyan</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.stepTitle}>Etap preparasyon</Text>
              {steps.map((s, i) => (
                <View key={i} style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.textInput, styles.textArea]}
                      value={s.description_fr}
                      onChangeText={(v) => updateStep(i, 'description_fr', v)}
                      placeholder={`Etap ${i + 1} (Fransè)`}
                      placeholderTextColor={Colors.textSecondary}
                      multiline
                    />
                  </View>
                  {steps.length > 1 && (
                    <TouchableOpacity onPress={() => removeStep(i)} style={styles.removeBtn}>
                      <Ionicons name="close-circle" size={24} color={Colors.error} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              <TouchableOpacity testID="add-step-btn" style={styles.addBtn} onPress={addStep}>
                <Ionicons name="add-circle" size={20} color={Colors.primary} />
                <Text style={styles.addBtnText}>Ajoute etap</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>

        {/* Navigation buttons */}
        <View style={styles.navRow}>
          {step > 0 && (
            <TouchableOpacity testID="submit-prev-btn" style={styles.prevBtn} onPress={() => setStep(step - 1)}>
              <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
              <Text style={styles.prevBtnText}>Retounen</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }} />
          {step < 2 ? (
            <TouchableOpacity testID="submit-next-btn" style={styles.nextBtn} onPress={() => setStep(step + 1)}>
              <Text style={styles.nextBtnText}>Swivan</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              testID="submit-recipe-btn"
              style={[styles.nextBtn, submitting && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="send" size={18} color="#fff" />
                  <Text style={styles.nextBtnText}>Soumèt</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  stepIndicator: { fontSize: 14, fontWeight: '600', color: Colors.primary, backgroundColor: '#FFF0E8', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  progressBar: { height: 4, backgroundColor: Colors.border, marginHorizontal: 20, marginTop: 12, borderRadius: 2 },
  progressFill: { height: '100%', backgroundColor: Colors.primary, borderRadius: 2 },
  formContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 120 },
  stepTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  textInput: {
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: Colors.textPrimary
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  pillsRow: { gap: 8, paddingVertical: 4 },
  rowPills: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 20, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface, gap: 6
  },
  pillActive: { borderColor: Colors.primary, backgroundColor: '#FFF0E8' },
  pillEmoji: { fontSize: 16 },
  pillText: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },
  pillTextActive: { color: Colors.primary, fontWeight: '600' },
  timeRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  timeField: { flex: 1 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  ingredientFields: { flex: 1, flexDirection: 'row', gap: 6 },
  removeBtn: { marginLeft: 8, padding: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, marginTop: 8 },
  addBtnText: { fontSize: 15, fontWeight: '600', color: Colors.primary },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 10 },
  stepNumber: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  stepNumberText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  navRow: { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 16, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.background },
  prevBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.border, gap: 6 },
  prevBtnText: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  nextBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, backgroundColor: Colors.primary, gap: 6 },
  nextBtnText: { fontSize: 15, fontWeight: '600', color: '#fff' },
  successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  successIcon: { marginBottom: 20 },
  successTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, marginBottom: 8 },
  successText: { fontSize: 16, color: Colors.textSecondary, textAlign: 'center', marginBottom: 32 },
  submitAnotherBtn: { paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14, backgroundColor: Colors.primary },
  submitAnotherText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
