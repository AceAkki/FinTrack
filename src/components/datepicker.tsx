import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { MONTHS, parseYmd, todayYmd, ymd } from '../format';
import { Chip, Icon, IconBtn, T, useTheme } from '../ui';
import { FadeIn } from './anim';
import { Sheet } from './sheet';

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * In-app calendar in a bottom sheet (replaces the phone's own date dialog).
 * `value` and the picked date are "YYYY-MM-DD" strings. Tapping the month name jumps to any month or year.
 */
export function DatePickerSheet({ visible, value, onClose, onPick, title = 'Pick a date' }: { visible: boolean; value: string; onClose: () => void; onPick: (v: string) => void; title?: string }) {
  const { c } = useTheme();
  const base = value ? parseYmd(value) : new Date();
  const [vy, setVy] = useState(base.getFullYear());
  const [vm, setVm] = useState(base.getMonth());
  const [jump, setJump] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const d = value ? parseYmd(value) : new Date();
    setVy(d.getFullYear()); setVm(d.getMonth()); setJump(false);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayYmd();
  const weeks = useMemo(() => {
    const lead = (new Date(vy, vm, 1).getDay() + 6) % 7; // Monday first
    const days = new Date(vy, vm + 1, 0).getDate();
    const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [vy, vm]);

  const step = (d: number) => { let m = vm + d, y = vy; if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; } setVm(m); setVy(y); };
  const pick = (v: string) => { onPick(v); onClose(); };
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  const years = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() + 1 - i);
  if (vy < years[years.length - 1]) years.push(vy);

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          <Chip icon="calendar-today" label="Today" active={value === today} onPress={() => pick(today)} />
          <Chip icon="calendar-arrow-left" label="Yesterday" active={value === yesterday} onPress={() => pick(yesterday)} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <IconBtn icon="chevron-left" size={38} bg={c.input} onPress={() => step(-1)} label="Previous month" />
          <Pressable onPress={() => setJump(!jump)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Choose month and year">
            <T weight="800" size={16}>{MONTHS_LONG[vm]} {vy}</T>
            <View style={{ marginLeft: 4 }}><Icon name={jump ? 'chevron-up' : 'chevron-down'} size={20} color={c.sub} /></View>
          </Pressable>
          <IconBtn icon="chevron-right" size={38} bg={c.input} onPress={() => step(1)} label="Next month" />
        </View>

        {jump ? (
          <FadeIn y={6} duration={220}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
              {years.map((y) => <Chip key={y} label={String(y)} active={y === vy} onPress={() => setVy(y)} />)}
            </ScrollView>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {MONTHS.map((m, k) => (
                <Pressable key={m} onPress={() => { setVm(k); setJump(false); }} style={{ width: '25%', padding: 4 }}>
                  <View style={{ paddingVertical: 13, borderRadius: 14, alignItems: 'center', backgroundColor: k === vm ? c.primary : c.input }}>
                    <T weight="700" color={k === vm ? c.onPrimary : c.text}>{m}</T>
                  </View>
                </Pressable>
              ))}
            </View>
          </FadeIn>
        ) : (
          <FadeIn key={vy + '-' + vm} y={6} duration={200}>
            <View style={{ flexDirection: 'row', marginBottom: 4 }}>
              {WEEK.map((w, i) => <View key={i} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}><T size={12} weight="700" color={i > 4 ? c.red : c.faint}>{w}</T></View>)}
            </View>
            {weeks.map((row, ri) => (
              <View key={ri} style={{ flexDirection: 'row' }}>
                {row.map((d, ci) => {
                  if (d == null) return <View key={ci} style={{ flex: 1, height: 44 }} />;
                  const v = ymd(new Date(vy, vm, d));
                  const sel = v === value, tod = v === today;
                  return (
                    <Pressable key={ci} onPress={() => pick(v)} style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={d + ' ' + MONTHS_LONG[vm]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? c.primary : 'transparent', borderWidth: tod && !sel ? 1.5 : 0, borderColor: c.primary }}>
                        <T weight={sel || tod ? '800' : '500'} size={15} color={sel ? c.onPrimary : tod ? c.primary : c.text}>{d}</T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </FadeIn>
        )}
      </View>
    </Sheet>
  );
}
