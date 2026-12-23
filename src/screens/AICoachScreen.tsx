import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, TextInput, Pressable, FlatList, StyleSheet, KeyboardAvoidingView, Platform, NativeModules, ScrollView } from 'react-native';
import { ParsedTransaction } from '../lib/smsParser';
import { Theme } from '../theme/themes';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Orb } from '../components/Orb';
import QStatus from '../components/QStatus';
import Reveal from '../components/Reveal';
import Sheet from '../components/ui/Sheet';
import Text from '../components/ui/Text';
import DiagnosticSteps from '../components/coach/DiagnosticSteps';
import { buildFacts } from '../lib/coachFacts';
import { answerQuestion } from '../coach';
import type { CoachContext } from '../coach';
import RoundButton from '../components/ui/RoundButton';
import IconBadge from '../components/ui/IconBadge';
import { GlowName, glowFor } from '../theme/glows';
import { Typography } from '../theme/typography';
import { TypeScale } from '../theme/tokens';

const { SmsModule } = NativeModules;
const SESSIONS_STORAGE_KEY = 'centiq_chat_sessions_v2'; // New key to reset old chats

interface Message { role: 'user' | 'assistant'; content: string; }
interface ChatSession { id: string; title: string; messages: Message[]; updatedAt: number; }
interface Props {
  transactions: ParsedTransaction[];
  scores: { discipline: number; impulse: number; volatility: number; wellness: number; savingsRate: number };
  theme: Theme;
}

const SUGGESTED_QUESTIONS = [
  'Roast my spending habits',
  'Why is my impulse score high?',
  'Give me a harsh saving tip',
  'What is my financial persona?',
  'How much did I waste on food?',
  'Tell me a finance joke',
];

// Each starter question gets its own colour and icon so the list reads at a glance.
const QUESTION_LOOK: { [q: string]: { glow: GlowName; icon: string } } = {
  'Roast my spending habits': { glow: 'ember', icon: 'fire' },
  'Why is my impulse score high?': { glow: 'plum', icon: 'flash-outline' },
  'Give me a harsh saving tip': { glow: 'sage', icon: 'piggy-bank-outline' },
  'What is my financial persona?': { glow: 'dusk', icon: 'drama-masks' },
  'How much did I waste on food?': { glow: 'amber', icon: 'silverware-fork-knife' },
  'Tell me a finance joke': { glow: 'orchid', icon: 'emoticon-happy-outline' },
};

// PASTE YOUR GEMINI API KEY HERE
const API_KEY = 'GEMINI_API_HERE';

export default function AICoachScreen({ transactions, scores, theme }: Props) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingData, setIsFetchingData] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const facts = useMemo(() => buildFacts(transactions), [transactions]);
  const ctxRef = useRef<CoachContext>({ turns: 0 });                       // what the last question was about, for follow-ups
  const budgetsRef = useRef<{ [category: string]: number }>({});
  useEffect(() => { (async () => { try { const raw = await SmsModule.loadData('budgets:v1'); if (raw) { budgetsRef.current = JSON.parse(raw); } } catch { /* no budgets yet */ } })(); }, []);

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const raw = await SmsModule.loadData(SESSIONS_STORAGE_KEY);
        if (raw) setSessions(JSON.parse(raw));
      } catch (e) {} finally { setIsFetchingData(false); }
    };
    loadSessions();
  }, []);

  useEffect(() => {
    if (sessions.length > 0) SmsModule.saveData(SESSIONS_STORAGE_KEY, JSON.stringify(sessions)).catch(() => {});
  }, [sessions]);

  const startNewChat = () => { setActiveSessionId(null); setMessages([]); setShowHistory(false); ctxRef.current = { turns: 0 }; };
  const openChat = (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (session) { setActiveSessionId(id); setMessages(session.messages); setShowHistory(false); }
  };
  const deleteChat = (id: string) => {
    setSessions(prev => prev.filter(s => s.id !== id));
    if (activeSessionId === id) startNewChat();
  };

  // 1. Fast Local Brain (Funny & Sarcastic)
  const getLocalResponse = (userText: string): string | null => {
    const msg = userText.toLowerCase();
    const debitTxns = transactions.filter(t => t.type === 'debit');
    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);
    const catTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount; });
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const topCat = sortedCats[0]?.[0] || 'Food';
    const topCatAmount = Math.round(sortedCats[0]?.[1] || 0);

    const merchants: { [key: string]: number } = {};
    debitTxns.slice(0, 50).forEach(t => { merchants[t.merchant] = (merchants[t.merchant] || 0) + t.amount; });
    const topMerchants = Object.entries(merchants).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const now = new Date();
    const monthlyDebit = debitTxns.filter(t => t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear()).reduce((a, b) => a + b.amount, 0);
    const monthlyCredit = transactions.filter(t => t.type === 'credit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear()).reduce((a, b) => a + b.amount, 0);
    const savedThisMonth = Math.round(monthlyCredit - monthlyDebit);

    if (msg.includes('roast')) return `Your spending habits? Let's just say your wallet is crying right now. You dropped ₹${Math.round(totalSpend).toLocaleString('en-IN')} overall. Your favorite hobby seems to be making ${topCat} richer by ₹${topCatAmount.toLocaleString('en-IN')}. Stop swiping your card like it's a magic wand! 🔥`;
    if (msg.includes('discipline') || msg.includes('improve')) return `Your Discipline score is ${scores.discipline}/100. To improve it, stop pretending you "need" another hoodie. Try making your weekly spending consistent instead of splurging every payday like a monarch on payday. 👑`;
    if (msg.includes('impulse') || msg.includes('impulsive')) {
      if (scores.impulse > 60) return `Your Impulse Index is ${scores.impulse}/100. High. Did you buy a samosa at 2 AM again? I see you. Try the 24-hour rule: wait a day before buying anything non-essential over ₹500. Your future self will thank you. 🛑`;
      return `Your Impulse Index is ${scores.impulse}/100. Surprisingly decent. Did someone steal your phone? Keep logging those 'Worth It' purchases so I know you're still human.`;
    }
    if (msg.includes('volatility')) return `Your Spending Volatility is ${scores.volatility}/100. This measures how wildly your spending swings. ${scores.volatility > 60 ? "Yours swings more than a pendulum. Calm down." : "Yours is steady. Boring, but good for your bank account."} 📉`;
    if (msg.includes('persona')) return `Based on your data, you've been assigned a Financial Persona. Check the top of your Dashboard to see if you're a 'Midnight Impulser' or a 'Stealth Saver'. Spoiler: you're probably the impulsive one. 🎭`;
    if (msg.includes('unusual') || msg.includes('anomaly')) {
      const avgAmt = debitTxns.length > 0 ? totalSpend / debitTxns.length : 0;
      const highValueTxns = debitTxns.filter(t => t.amount > avgAmt * 3);
      if (highValueTxns.length > 0) return `Yes, I detected ${highValueTxns.length} transactions significantly larger than your average. The largest was ₹${Math.round(highValueTxns[0].amount)}. Did you accidentally buy a Rolex or just forgot you had a budget? ⌚`;
      return "Good news! I haven't detected any statistically unusual transactions. You're consistently broke in a very predictable way. 📊";
    }
    if (msg.includes('save this month') || msg.includes('saved this month') || msg.includes('savings')) {
      if (savedThisMonth >= 0) return `So far this month, you've saved ₹${savedThisMonth.toLocaleString('en-IN')}. That's a savings rate of ${Math.round(scores.savingsRate)}%. Don't spend it all at once on a new keyboard. 💰`;
      return `Uh oh! You are currently over budget for this month by ₹${Math.abs(savedThisMonth).toLocaleString('en-IN')}. Time to embrace the ramen noodle diet. 🍜`;
    }
    if (msg.includes('category') || msg.includes('spend') || msg.includes('food') || msg.includes('shopping')) {
        const catDescription = sortedCats.map(c => `${c[0]} (₹${Math.round(c[1])})`).join(', ');
        return `Your spending is mainly spread across: ${catDescription}. Your kryptonite is definitely ${topCat}. If you cut back by just 15% there, you'd actually have money for retirement. Just saying. 🛍️`;
    }
    if (msg.includes('merchant') || msg.includes('where')) {
        const merchantDesc = topMerchants.map(m => `${m[0]} (₹${Math.round(m[1])})`).join(', ');
        return `Your most visited spots are: ${merchantDesc}. You're basically a shareholder of ${topMerchants[0]?.[0] || 'your favorite store'} at this point. 💸`;
    }
    if (msg.includes('weekend')) return `You tend to overspend on weekends. Try setting a strict 'weekend cash envelope'. Once the cash is gone, you stay home. No more 2 AM Swiggy sessions. 🛵`;
    if (msg.includes('harsh') || msg.includes('tip') || msg.includes('advice') || msg.includes('save money')) return "Harsh tip? Okay. You don't need another subscription. Cancel Netflix, make your own coffee, and stop buying things you'll use once. Automate your savings so the money disappears before you can spend it on dumb stuff. 💸";
    if (msg.includes('joke')) return "Why did the wallet go to therapy? Because it felt empty inside. Just like yours will if you don't start budgeting. 🤡";
    if (msg.includes('wellness') || msg.includes('score')) return `Your Financial Wellness Score is ${scores.wellness}/100. This is a composite of your discipline, impulse control, and volatility. ${scores.wellness >= 70 ? "Show off." : "Yikes. Let's work on that."}`;
    if (/\b(hi|hello|hey)\b/i.test(userText)) return "Hey there. Ready to face the financial truth? Ask me to roast your spending or check your impulse score. 👋";

    return null; // Fallback to Gemini
  };

  // Open-ended questions only. The model receives totals and shares, never merchants, dates or raw transactions,
  // and its reply is shown only if every figure in it matches the data (see src/coach/llm.ts).
  const callGemini = async (prompt: string): Promise<string | null> => {
    if (API_KEY === 'GEMINI_API_HERE') { return null; }
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 300, temperature: 0.4 } }),
      });
      if (!response.ok) { return null; }
      const json = await response.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
    } catch { return null; }
  };

  const sendMessage = async (textToSend?: string) => {
    const messageText = textToSend || inputText;
    if (!messageText.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: messageText };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputText('');
    setIsLoading(true);

    // 1) the question engine works the answer out from the user's own transactions,
    // 2) the app's built-in lines handle roast / tip / joke / persona,
    // 3) only a question nothing else can answer goes to the AI model, and its reply is checked against the data.
    const started = Date.now();
    const answer = await answerQuestion({
      question: messageText,
      data: { transactions, now: new Date(), scores, budgets: budgetsRef.current },
      ctx: ctxRef.current,
      tone: 'sassy',
      legacy: getLocalResponse,
      llm: callGemini,
    }).catch(() => null);
    if (answer) { ctxRef.current = answer.ctx; }
    const pause = Math.max(0, 900 - (Date.now() - started));       // let the "reading your data" lines show for a moment

    setTimeout(async () => {
      const botResponse = answer ? answer.text : "I couldn't work that one out just now. Ask me about your spending, like \"How much did I spend this month?\"";

      const aiMessage: Message = { role: 'assistant', content: botResponse };
      const finalMessages = [...newMessages, aiMessage];
      setMessages(finalMessages);
      setIsLoading(false);

      // Save or Update Session
      if (activeSessionId) {
        setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, messages: finalMessages, updatedAt: Date.now() } : s));
      } else {
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title: messageText.substring(0, 30) + (messageText.length > 30 ? '...' : ''),
          messages: finalMessages,
          updatedAt: Date.now()
        };
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
      }
    }, pause);
  };

  useEffect(() => {
    if (flatListRef.current) setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages, isLoading]);

  // Saved chats load from the phone in a few milliseconds. A blank beats a spinner that flashes and goes.
  if (isFetchingData) return <View style={styles.loading} />;

  const iconButton = (icon: string, label: string, onPress: () => void) => <RoundButton icon={icon} label={label} onPress={onPress} theme={theme} size={44} />;

  return (
    <KeyboardAvoidingView
        style={styles.wrap}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 120 : 0}
    >
      <View style={styles.header}>
        {iconButton('history', 'Past chats', () => setShowHistory(true))}
        {messages.length > 0 ? iconButton('plus', 'New chat', startNewChat) : null}
      </View>

      {messages.length === 0 ? (
        <ScrollView style={styles.fill} contentContainerStyle={styles.start} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Reveal index={0}>
            <Orb size={84} reach={1.7} theme={theme} style={styles.coin} />
            <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Ask Q why.</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>It knows your spending, and it will be honest about it.</Text>
          </Reveal>
          <Reveal index={1} style={{ ...styles.questions, backgroundColor: theme.glass }}>
            {SUGGESTED_QUESTIONS.map((q, i) => (
              <Pressable key={q} accessibilityRole="button" accessibilityLabel={q} onPress={() => sendMessage(q)} style={({ pressed }) => [styles.question, i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }, { opacity: pressed ? 0.6 : 1 }]}>
                <IconBadge icon={QUESTION_LOOK[q]?.icon || 'help'} glow={QUESTION_LOOK[q]?.glow || 'slate'} theme={theme} size={32} />
                <Text style={[styles.body, styles.fill, { color: theme.textPrimary }]}>{q}</Text>
                <Icon name="chevron-right" size={20} color={theme.textSecondary} />
              </Pressable>
            ))}
          </Reveal>
        </ScrollView>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(_, index) => index.toString()}
          contentContainerStyle={styles.thread}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            item.role === 'user' ? (
              <View style={[styles.mine, { backgroundColor: glowFor('cobalt', theme).edge }]}><Text style={[styles.body, { color: theme.textPrimary }]}>{item.content}</Text></View>
            ) : (
              <Reveal>
                <View style={[styles.answer, { backgroundColor: theme.glass, borderColor: glowFor('dusk', theme).edge }]}>
                  <QStatus text="diagnosis" tone="ai" theme={theme} />
                  <Text style={[styles.body, styles.answerText, { color: theme.textPrimary }]}>{item.content}</Text>
                </View>
              </Reveal>
            )
          )}
        />
      )}

      {isLoading && <DiagnosticSteps facts={facts} theme={theme} />}

      <View style={[styles.inputRow, { backgroundColor: theme.glass, borderColor: theme.borderStrong }]}>
        <TextInput
          style={[styles.input, { color: theme.textPrimary }]}
          placeholder="Ask me anything..."
          placeholderTextColor={theme.textSecondary}
          value={inputText}
          onChangeText={setInputText}
          multiline
        />
        <RoundButton icon="arrow-up" label="Send message" onPress={() => sendMessage()} disabled={isLoading} theme={theme} size={44} />
      </View>

      <Sheet visible={showHistory} onClose={() => setShowHistory(false)} title="Past chats" theme={theme}>
        <FlatList
          style={styles.list}
          data={sessions}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={[styles.body, { color: theme.textSecondary }]}>No past chats yet.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.history, { borderBottomColor: theme.border }]}>
              <Pressable accessibilityRole="button" onPress={() => openChat(item.id)} style={styles.fill}>
                <Text style={{ color: theme.textPrimary, fontSize: TypeScale.body }} numberOfLines={1}>{item.title}</Text>
                <Text style={[styles.small, { color: theme.textSecondary }]}>{new Date(item.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
              </Pressable>
              {iconButton('trash-can-outline', `Delete ${item.title}`, () => deleteChat(item.id))}
            </View>
          )}
        />
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrap: { flex: 1, marginTop: 8 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, minHeight: 44 },
  start: { paddingBottom: 24 },
  // The scroll view clips whatever sticks out of it, so the glow gets room on the left and top instead of being cut off.
  coin: { marginLeft: 36, marginTop: 34, marginBottom: 28 },
  title: { fontSize: TypeScale.title, lineHeight: 42, marginTop: 14, marginBottom: 4 },
  body: { fontSize: TypeScale.body, lineHeight: 24 },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  questions: { marginTop: 22, borderRadius: 24, paddingHorizontal: 18 },
  question: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  thread: { paddingBottom: 20 },
  mine: { alignSelf: 'flex-end', maxWidth: '84%', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11, marginTop: 16, marginBottom: 10 },
  answer: { borderRadius: 24, padding: 18, borderWidth: 1 },
  answerText: { marginTop: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 27, borderWidth: 1, paddingLeft: 20, paddingRight: 5, minHeight: 54, marginBottom: Platform.OS === 'ios' ? 40 : 104 },
  input: { flex: 1, fontSize: TypeScale.body, maxHeight: 96, paddingVertical: 10, textAlignVertical: 'center', fontFamily: Typography.fontFamilyRegular },
  list: { flexGrow: 0 },
  history: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1 },
});
