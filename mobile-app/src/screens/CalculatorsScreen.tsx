import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';
import {
  estimateVramGb,
  LLM_MODELS,
  LOCAL_MODELS,
  QUANT_OPTIONS,
  recommendGpu,
} from '../data/calculatorsData';
import { useApp } from '../context/AppContext';
import { getRtlLayout } from '../utils/rtl';

const REQ_PRESETS = [100, 500, 2000, 10000];
const TOK_PRESETS = [
  { label: 'Short (1K/500)', inTok: 1000, outTok: 500 },
  { label: 'Coding (8K/2K)', inTok: 8000, outTok: 2000 },
  { label: 'Agent (32K/4K)', inTok: 32000, outTok: 4000 },
];
const CTX_PRESETS = [4, 8, 16, 32, 64];

export const CalculatorsScreen: React.FC = () => {
  const { isHe } = useApp();
  const [tab, setTab] = useState<'pricing' | 'vram'>('pricing');

  // Pricing state
  const [reqsPerDay, setReqsPerDay] = useState<number>(500);
  const [tokIdx, setTokIdx] = useState<number>(1);

  // VRAM state
  const [modelIdx, setModelIdx] = useState<number>(2);
  const [quantIdx, setQuantIdx] = useState<number>(0);
  const [ctxK, setCtxK] = useState<number>(16);

  const { align, rowDir, writingDirection, autoStartMargin, endAlignItems } = getRtlLayout(isHe);

  const tok = TOK_PRESETS[tokIdx];
  const monthlyReqs = reqsPerDay * 30;
  const monthlyInM = (monthlyReqs * tok.inTok) / 1_000_000;
  const monthlyOutM = (monthlyReqs * tok.outTok) / 1_000_000;

  const rankedModels = [...LLM_MODELS]
    .map((m) => ({
      ...m,
      monthlyCost: monthlyInM * m.inputPer1M + monthlyOutM * m.outputPer1M,
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost);

  const localModel = LOCAL_MODELS[modelIdx];
  const quant = QUANT_OPTIONS[quantIdx];
  const vramGb = estimateVramGb(localModel.paramsB, quant.bytesPerParam, ctxK, localModel.kvFactorGbPer1kCtx);
  const gpuRec = recommendGpu(vramGb, isHe);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { textAlign: align, writingDirection }]}>
          {isHe ? 'מחשבוני AI אופליין' : 'Offline AI Calculators'}
        </Text>
        <Text style={[styles.subtitle, { textAlign: align, writingDirection }]}>
          {isHe ? 'מודלי דצמבר 2026 · חישוב מיידי ללא אינטרנט' : 'Dec 2026 frontier models · Instant offline math'}
        </Text>

        {/* Segmented Control */}
        <View style={styles.segment}>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'pricing' && styles.segBtnActive]}
            onPress={() => setTab('pricing')}
          >
            <Ionicons name="cash-outline" size={16} color={tab === 'pricing' ? '#FFF' : COLORS.textMuted} />
            <Text style={[styles.segText, tab === 'pricing' && styles.segTextActive]}>
              {isHe ? 'עלויות API' : 'LLM Pricing'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'vram' && styles.segBtnActive]}
            onPress={() => setTab('vram')}
          >
            <Ionicons name="hardware-chip-outline" size={16} color={tab === 'vram' ? '#FFF' : COLORS.textMuted} />
            <Text style={[styles.segText, tab === 'vram' && styles.segTextActive]}>
              {isHe ? 'מחשבון VRAM' : 'Local VRAM'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === 'pricing' ? (
          <>
            <View style={styles.panel}>
              <Text style={[styles.label, { textAlign: align, writingDirection }]}>
                {isHe ? 'בקשות ביום (×30 ימים)' : 'Requests per Day (×30 days)'}
              </Text>
              <View style={[styles.chipRow, { flexDirection: rowDir }]}>
                {REQ_PRESETS.map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.chip, reqsPerDay === r && styles.chipActive]}
                    onPress={() => setReqsPerDay(r)}
                  >
                    <Text style={[styles.chipText, reqsPerDay === r && styles.chipTextActive]}>
                      {r.toLocaleString()}/d
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { textAlign: align, writingDirection, marginTop: 14 }]}>
                {isHe ? 'פרופיל טוקנים (קלט / פלט)' : 'Token Profile (Input / Output)'}
              </Text>
              <View style={[styles.chipRow, { flexDirection: rowDir }]}>
                {TOK_PRESETS.map((p, i) => (
                  <TouchableOpacity
                    key={p.label}
                    style={[styles.chip, tokIdx === i && styles.chipActive]}
                    onPress={() => setTokIdx(i)}
                  >
                    <Text style={[styles.chipText, tokIdx === i && styles.chipTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.volumeNote, { textAlign: align, writingDirection }]}>
                {isHe
                  ? `נפח חודשי: ${monthlyInM.toFixed(1)}M קלט · ${monthlyOutM.toFixed(1)}M פלט`
                  : `Monthly volume: ${monthlyInM.toFixed(1)}M input · ${monthlyOutM.toFixed(1)}M output tokens`}
              </Text>
            </View>

            {rankedModels.map((m, idx) => (
              <View key={m.id} style={[styles.resultCard, idx === 0 && styles.bestCard]}>
                <View style={[styles.resultTop, { flexDirection: rowDir }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modelName, { textAlign: align, writingDirection }]}>{m.name}</Text>
                    <Text style={[styles.modelMeta, { textAlign: align, writingDirection }]}>
                      {m.provider} · ${m.inputPer1M}/{m.outputPer1M} per 1M · {m.contextK}K ctx
                    </Text>
                  </View>
                  <View style={{ alignItems: endAlignItems }}>
                    <Text style={styles.priceVal}>${m.monthlyCost.toFixed(2)}</Text>
                    <Text style={styles.priceUnit}>{isHe ? 'לחודש' : '/ month'}</Text>
                  </View>
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <View style={styles.vramHero}>
              <Text style={styles.vramLabel}>{isHe ? 'זיכרון VRAM משוער נדרש' : 'ESTIMATED VRAM REQUIRED'}</Text>
              <Text style={styles.vramNumber}>{vramGb} GB</Text>
              <View style={styles.gpuPill}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.emerald} />
                <Text style={styles.gpuText}>{gpuRec}</Text>
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={[styles.label, { textAlign: align, writingDirection }]}>
                {isHe ? 'בחר גודל מודל מקומי' : 'Select Open-Weight Model'}
              </Text>
              <View style={styles.colList}>
                {LOCAL_MODELS.map((m, i) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.listOption, modelIdx === i && styles.listOptionActive]}
                    onPress={() => setModelIdx(i)}
                  >
                    <Text style={[styles.listOptionText, modelIdx === i && { color: '#FFF', fontWeight: '700' }]}>
                      {m.name}
                    </Text>
                    <Text style={styles.listOptionSub}>{m.paramsB}B</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { textAlign: align, writingDirection, marginTop: 16 }]}>
                {isHe ? 'קוונטיזציה (Quantization)' : 'Quantization Precision'}
              </Text>
              <View style={[styles.chipRow, { flexDirection: rowDir }]}>
                {QUANT_OPTIONS.map((q, i) => (
                  <TouchableOpacity
                    key={q.id}
                    style={[styles.chip, quantIdx === i && styles.chipActive]}
                    onPress={() => setQuantIdx(i)}
                  >
                    <Text style={[styles.chipText, quantIdx === i && styles.chipTextActive]}>{q.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { textAlign: align, writingDirection, marginTop: 16 }]}>
                {isHe ? 'חלון הקשר (Context Window)' : 'Context Length'}
              </Text>
              <View style={[styles.chipRow, { flexDirection: rowDir }]}>
                {CTX_PRESETS.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.chip, ctxK === c && styles.chipActive]}
                    onPress={() => setCtxK(c)}
                  >
                    <Text style={[styles.chipText, ctxK === c && styles.chipTextActive]}>{c}K</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 3 },
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segBtnActive: { backgroundColor: COLORS.accent },
  segText: { color: COLORS.textMuted, fontSize: 13.5, fontWeight: '700' },
  segTextActive: { color: '#FFFFFF' },
  scroll: { padding: 14, gap: 12, paddingBottom: 36 },
  panel: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  volumeNote: { color: COLORS.cyan, fontSize: 12, marginTop: 12, fontWeight: '600' },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bestCard: { borderColor: COLORS.emerald },
  resultTop: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  modelName: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  modelMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  priceVal: { color: COLORS.emerald, fontSize: 20, fontWeight: '800' },
  priceUnit: { color: COLORS.textMuted, fontSize: 11 },
  vramHero: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    gap: 8,
  },
  vramLabel: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.8 },
  vramNumber: { color: COLORS.cyan, fontSize: 44, fontWeight: '900' },
  gpuPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  gpuText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  colList: { gap: 8 },
  listOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  listOptionActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft },
  listOptionText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  listOptionSub: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
});
