import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Check,
  Camera,
  Mic,
  PenTool,
  Plus,
  Users,
  Car,
  Sparkles,
  RotateCcw,
  Trash2,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Square,
  Receipt,
  ShieldCheck,
  X,
  Wifi,
  Battery,
  MessageSquare,
  Send,
  Utensils,
  Home,
  Plane,
  Edit3,
  User,
  Activity
} from 'lucide-react';

// --- INITIAL DATA & SCENARIO PRESETS ---
const INITIAL_MEMBERS = [
  { id: 'you', name: 'You', isGuest: false },
  { id: 'john', name: 'John', isGuest: false },
  { id: 'ana', name: 'Ana', isGuest: false },
];

const INITIAL_EXPENSES = [
  {
    id: 'exp-1',
    title: 'Airbnb Villa Vallarta',
    category: 'home',
    amount: 1240.0,
    paidBy: 'you',
    date: 'Dec 4, 2026',
    splitMode: 'Equal',
    inputMethod: 'Manual Split',
    shares: { you: 413.34, john: 413.33, ana: 413.33 },
    settledMembers: { ana: true },
    items: null,
    comments: [
      { id: 'c-1', author: 'Ana', text: 'Sent my $413.33 share via Zelle!', time: 'Dec 5' },
    ],
  },
  {
    id: 'exp-2',
    title: 'Tacos El Fogón Dinner',
    category: 'food',
    amount: 148.5,
    paidBy: 'john',
    date: 'Dec 5, 2026',
    splitMode: 'Itemized',
    inputMethod: 'Split via AI Receipt',
    shares: { you: 54.5, john: 48.0, ana: 46.0 },
    settledMembers: {},
    items: [
      {
        id: 'taco-1',
        name: 'Al Pastor Platter & Drinks',
        price: 102.5,
        mode: 'Amount',
        splits: { you: 54.5, john: 48.0, ana: 0 },
        percentages: { you: 53.2, john: 46.8, ana: 0 },
      },
      {
        id: 'taco-2',
        name: 'Seafood Ceviche & Flan',
        price: 46.0,
        mode: 'Amount',
        splits: { you: 0, john: 0, ana: 46.0 },
        percentages: { you: 0, john: 0, ana: 100 },
      },
    ],
    comments: [
      { id: 'c-2', author: 'John', text: 'Included 18% tip on the receipt.', time: 'Dec 5' },
    ],
  },
  {
    id: 'exp-3',
    title: 'Airport Shuttle',
    category: 'travel',
    amount: 95.0,
    paidBy: 'ana',
    date: 'Dec 6, 2026',
    splitMode: 'Equal',
    inputMethod: 'Split via Voice',
    shares: { you: 31.67, john: 31.67, ana: 31.66 },
    settledMembers: {},
    items: null,
    comments: [],
  },
];

// Preset item structures matching Figures 1, 2, 3
const PRESET_SIMPLE_GAS = [
  {
    id: 'item-fuel',
    name: 'Fuel',
    price: 205.0,
    mode: 'Amount',
    splits: { you: 205.0, john: 0, ana: 0 },
    percentages: { you: 100, john: 0, ana: 0 },
  },
  {
    id: 'item-wash',
    name: 'Car wash',
    price: 45.0,
    mode: 'Amount',
    splits: { you: 0, john: 45.0, ana: 0 },
    percentages: { you: 0, john: 100, ana: 0 },
  },
];

const PRESET_COMPLEX_WIREFRAME = [
  {
    id: 'item-fuel',
    name: 'Fuel',
    price: 205.0,
    mode: 'Amount',
    splits: { you: 187.0, john: 18.0, ana: 0 },
    percentages: { you: 91.22, john: 8.78, ana: 0 },
  },
  {
    id: 'item-wash',
    name: 'Car wash',
    price: 45.0,
    mode: 'Percent',
    splits: { you: 9.0, john: 27.0, ana: 9.0 },
    percentages: { you: 20, john: 60, ana: 20 },
  },
];

// --- HELPER: UNIFIED ITEMIZED SPLIT EDITOR COMPONENT ---
// Used across Prototype 1 (Assign Items), Prototype 2 (Review Voice), and Prototype 3 (Review Handwriting)
function ItemizedSplitEditor({
  items,
  setItems,
  members,
  onAddGuest,
  totalExpense,
  onApply,
  secondaryActionLabel,
  onSecondaryAction,
  sourceBadge,
}) {
  const [expandedItemId, setExpandedItemId] = useState(items[1]?.id || items[0]?.id);
  const [showAddGuestInput, setShowAddGuestInput] = useState(false);
  const [guestName, setGuestName] = useState('');

  // Recalculate item splits whenever mode or inputs change
  const handleModeChange = (itemId, newMode) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const activeMembers = members.filter((m) => (item.splits[m.id] || 0) > 0 || m.id === 'you' || m.id === 'john');
        const count = activeMembers.length || 1;
        if (newMode === 'Equal') {
          const equalAmt = Number((item.price / count).toFixed(2));
          const equalPct = Number((100 / count).toFixed(1));
          const nextSplits = {};
          const nextPcts = {};
          members.forEach((m, idx) => {
            if (activeMembers.some((am) => am.id === m.id)) {
              nextSplits[m.id] =
                idx === activeMembers.length - 1
                  ? Number((item.price - equalAmt * (count - 1)).toFixed(2))
                  : equalAmt;
              nextPcts[m.id] = equalPct;
            } else {
              nextSplits[m.id] = 0;
              nextPcts[m.id] = 0;
            }
          });
          return { ...item, mode: newMode, splits: nextSplits, percentages: nextPcts };
        }
        return { ...item, mode: newMode };
      })
    );
  };

  const handleAmountChange = (itemId, memberId, val) => {
    const num = Math.max(0, parseFloat(val) || 0);
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextSplits = { ...item.splits, [memberId]: num };
        const nextPcts = { ...item.percentages };
        members.forEach((m) => {
          nextPcts[m.id] = item.price > 0 ? Number((((nextSplits[m.id] || 0) / item.price) * 100).toFixed(1)) : 0;
        });
        return { ...item, splits: nextSplits, percentages: nextPcts };
      })
    );
  };

  const handlePercentChange = (itemId, memberId, val) => {
    const pct = Math.max(0, Math.min(100, parseFloat(val) || 0));
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextPcts = { ...item.percentages, [memberId]: pct };
        const nextSplits = { ...item.splits };
        members.forEach((m) => {
          nextSplits[m.id] = Number(((item.price * (nextPcts[m.id] || 0)) / 100).toFixed(2));
        });
        return { ...item, splits: nextSplits, percentages: nextPcts };
      })
    );
  };

  const toggleMemberInEqual = (itemId, memberId) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const currentlyIn = (item.splits[memberId] || 0) > 0;
        const currentParticipants = members.filter((m) => (item.splits[m.id] || 0) > 0);
        let nextParticipants = currentlyIn
          ? currentParticipants.filter((m) => m.id !== memberId)
          : [...currentParticipants, members.find((m) => m.id === memberId)];

        if (nextParticipants.length === 0) nextParticipants = [members[0]];
        const share = Number((item.price / nextParticipants.length).toFixed(2));
        const nextSplits = {};
        const nextPcts = {};
        members.forEach((m) => {
          if (nextParticipants.some((p) => p.id === m.id)) {
            nextSplits[m.id] = share;
            nextPcts[m.id] = Number((100 / nextParticipants.length).toFixed(1));
          } else {
            nextSplits[m.id] = 0;
            nextPcts[m.id] = 0;
          }
        });
        // Fix rounding penny on last participant
        const lastP = nextParticipants[nextParticipants.length - 1];
        const sumWithoutLast = nextParticipants
          .slice(0, -1)
          .reduce((acc, p) => acc + nextSplits[p.id], 0);
        nextSplits[lastP.id] = Number((item.price - sumWithoutLast).toFixed(2));

        return { ...item, splits: nextSplits, percentages: nextPcts };
      })
    );
  };

  const totalAssigned = useMemo(() => {
    return items.reduce((sum, item) => {
      const itemAssigned = Object.values(item.splits).reduce((a, b) => a + (Number(b) || 0), 0);
      return sum + itemAssigned;
    }, 0);
  }, [items]);

  const itemsSum = useMemo(() => items.reduce((s, i) => s + i.price, 0), [items]);
  const diff = Number((itemsSum - totalAssigned).toFixed(2));
  const isBalanced = Math.abs(diff) <= 0.05;
  const assignedPct = itemsSum > 0 ? Math.round((totalAssigned / itemsSum) * 100) : 100;

  const handleQuickAddGuest = (e) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    onAddGuest(guestName.trim());
    setGuestName('');
    setShowAddGuestInput(false);
  };

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-3 overflow-y-auto pr-0.5 pb-3">
        {sourceBadge && (
          <div className="flex items-center justify-between bg-[#1C1F24] border border-white/10 rounded-xl px-3 py-2 text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#1CC29F]" />
              {sourceBadge}
            </span>
            <span className="text-[#1CC29F] font-medium">Auto-parsed</span>
          </div>
        )}

        {/* Line Items Accordion List */}
        {items.map((item) => {
          const isExpanded = expandedItemId === item.id;
          const itemSum = Object.values(item.splits).reduce((a, b) => a + (Number(b) || 0), 0);
          const itemDiff = Number((item.price - itemSum).toFixed(2));

          return (
            <div
              key={item.id}
              className="bg-[#1C1F24] border border-white/10 rounded-2xl overflow-hidden transition-all"
            >
              {/* Item Header */}
              <button
                type="button"
                onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                className="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-white/[0.02]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-white">{item.name}</span>
                    {Math.abs(itemDiff) > 0.02 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        {itemDiff > 0 ? `$${itemDiff.toFixed(2)} left` : `+$${Math.abs(itemDiff).toFixed(2)} over`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-[230px]">
                    {members
                      .filter((m) => (item.splits[m.id] || 0) > 0)
                      .map((m) => `${m.name} $${(item.splits[m.id] || 0).toFixed(2)}`)
                      .join(' · ') || 'Unassigned'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-white">${item.price.toFixed(2)}</span>
                  <div className="w-6 h-6 rounded-md bg-white/5 flex items-center justify-center text-zinc-400">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </button>

              {/* Expanded Split Controls */}
              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-white/5 space-y-3">
                  {/* Equal | Amount | Percent Segmented Toggle */}
                  <div className="grid grid-cols-3 bg-[#121417] p-1 rounded-xl border border-white/10">
                    {['Equal', 'Amount', 'Percent'].map((modeOption) => (
                      <button
                        key={modeOption}
                        type="button"
                        onClick={() => handleModeChange(item.id, modeOption)}
                        className={`py-1.5 text-xs font-medium rounded-lg transition-all ${
                          item.mode === modeOption
                            ? 'bg-[#1CC29F] text-[#071D18] font-semibold shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {modeOption}
                      </button>
                    ))}
                  </div>

                  {/* Per-Member Split Rows */}
                  <div className="space-y-2">
                    {members.map((member) => {
                      const amt = item.splits[member.id] ?? 0;
                      const pct = item.percentages[member.id] ?? 0;
                      const isIncluded = amt > 0;

                      return (
                        <div key={member.id} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-[90px]">
                            <span className="text-sm text-zinc-200 font-medium">{member.name}</span>
                            {member.isGuest && (
                              <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                Guest
                              </span>
                            )}
                          </div>

                          {item.mode === 'Equal' && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-400">${amt.toFixed(2)}</span>
                              <button
                                type="button"
                                onClick={() => toggleMemberInEqual(item.id, member.id)}
                                className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors ${
                                  isIncluded
                                    ? 'bg-[#1CC29F] border-[#1CC29F] text-[#071D18]'
                                    : 'bg-[#121417] border-white/20 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </button>
                            </div>
                          )}

                          {item.mode === 'Amount' && (
                            <div className="flex items-center gap-1.5">
                              <div className="relative w-24">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-400">$</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={amt === 0 ? '' : amt}
                                  placeholder="0.00"
                                  onChange={(e) => handleAmountChange(item.id, member.id, e.target.value)}
                                  className="w-full bg-[#121417] border border-white/15 focus:border-[#1CC29F] rounded-lg pl-6 pr-2 py-1 text-right text-xs text-white outline-none"
                                />
                              </div>
                              <span className="text-[11px] text-zinc-500 w-10 text-right">{Math.round(pct)}%</span>
                            </div>
                          )}

                          {item.mode === 'Percent' && (
                            <div className="flex items-center gap-2">
                              <div className="relative w-20">
                                <input
                                  type="number"
                                  step="1"
                                  value={pct === 0 ? '' : pct}
                                  placeholder="0"
                                  onChange={(e) => handlePercentChange(item.id, member.id, e.target.value)}
                                  className="w-full bg-[#121417] border border-white/15 focus:border-[#1CC29F] rounded-lg pl-2 pr-6 py-1 text-right text-xs text-white outline-none"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400">%</span>
                              </div>
                              <span className="text-xs text-zinc-300 font-medium w-14 text-right">
                                ${amt.toFixed(2)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* + Add Person / Guest (No Account Needed) */}
        {!showAddGuestInput ? (
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowAddGuestInput(true)}
              className="text-xs font-medium text-[#1CC29F] hover:text-[#5EEAD4] flex items-center gap-1 py-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add person (or guest)
            </button>
            <span
              className={`text-xs flex items-center gap-1 font-medium ${
                isBalanced ? 'text-[#1CC29F]' : 'text-amber-400'
              }`}
            >
              {isBalanced ? (
                <>
                  <Check className="w-3.5 h-3.5" /> 100% assigned
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" /> {assignedPct}% (${Math.abs(diff).toFixed(2)}{' '}
                  {diff > 0 ? 'remaining' : 'over'})
                </>
              )}
            </span>
          </div>
        ) : (
          <form onSubmit={handleQuickAddGuest} className="flex items-center gap-2 bg-[#1C1F24] p-2 rounded-xl border border-white/10">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest name (no signup needed)"
              className="flex-1 bg-[#121417] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#1CC29F]"
              autoFocus
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-[#1CC29F] text-[#071D18] text-xs font-semibold"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowAddGuestInput(false)}
              className="p-1 text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* Footer Total & Action Buttons */}
      <div className="pt-3 border-t border-white/10 space-y-2.5 bg-[#121417]">
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-300 font-medium">Receipt / Expense total</span>
          <span className="text-base font-bold text-white">${itemsSum.toFixed(2)}</span>
        </div>

        <div className="flex items-center gap-2.5">
          {secondaryActionLabel && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="flex-1 py-3 px-3 rounded-xl border border-white/15 bg-[#1C1F24] hover:bg-white/5 text-zinc-200 text-xs font-semibold transition-colors"
            >
              {secondaryActionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onApply}
            disabled={!isBalanced}
            className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all shadow-lg ${
              isBalanced
                ? 'bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] shadow-emerald-500/20'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            Apply split
          </button>
        </div>
      </div>
    </div>
  );
}

// Helper for category icons
function ExpenseCategoryIcon({ category, title }) {
  const lower = (title || '').toLowerCase();
  if (category === 'gas' || lower.includes('gas') || lower.includes('car')) {
    return <Car className="w-5 h-5 text-pink-300" />;
  }
  if (category === 'home' || lower.includes('airbnb') || lower.includes('villa')) {
    return <Home className="w-5 h-5 text-amber-300" />;
  }
  if (category === 'food' || lower.includes('taco') || lower.includes('dinner')) {
    return <Utensils className="w-5 h-5 text-orange-300" />;
  }
  if (category === 'travel' || lower.includes('shuttle') || lower.includes('flight')) {
    return <Plane className="w-5 h-5 text-sky-300" />;
  }
  return <Receipt className="w-5 h-5 text-[#1CC29F]" />;
}

// --- MAIN APPLICATION ---
export default function App() {
  // Navigation Screens:
  // 'group' | 'expense_detail' | 'settle_up' | 'friends' | 'activity' | 'account' |
  // 'add_expense' | 'receipt_review' | 'receipt_assign' | 'voice_record' | 'voice_review' | 'handwriting_pad' | 'handwriting_review'
  const [screen, setScreen] = useState('group');
  const [activeBottomTab, setActiveBottomTab] = useState('groups');
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);
  const [editingExpenseId, setEditingExpenseId] = useState(null);

  // Core App State
  const [members, setMembers] = useState(INITIAL_MEMBERS);
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
  const [newGuestInput, setNewGuestInput] = useState('');
  const [showGroupAddMember, setShowGroupAddMember] = useState(false);

  // Expense Detail Screen State
  const [isEditingDetailSplit, setIsEditingDetailSplit] = useState(false);
  const [detailEditItems, setDetailEditItems] = useState([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Add Expense Draft State
  const [title, setTitle] = useState('Car Gas');
  const [amount, setAmount] = useState('250.00');
  const [paidBy, setPaidBy] = useState('you');
  const [splitTypeLabel, setSplitTypeLabel] = useState('equally');
  const [appliedMethodBadge, setAppliedMethodBadge] = useState('Manual Split');
  const [draftSavedTick, setDraftSavedTick] = useState(true);
  const [appliedItems, setAppliedItems] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Prototype 1: Receipt State
  const [receiptSource, setReceiptSource] = useState('Camera Capture');
  const [receiptItems, setReceiptItems] = useState(PRESET_SIMPLE_GAS);

  // Prototype 2: Voice State
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(11);
  const [voiceTranscript, setVoiceTranscript] = useState(
    'John owes 45 dollars for the car wash. The rest is mine.'
  );
  const [voiceItems, setVoiceItems] = useState(PRESET_SIMPLE_GAS);
  const recognitionRef = useRef(null);

  // Prototype 3: Handwriting Canvas State
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokes, setStrokes] = useState([]);
  const [currentStroke, setCurrentStroke] = useState([]);
  const [handwritingPresetType, setHandwritingPresetType] = useState('simple');
  const [handwritingItems, setHandwritingItems] = useState(PRESET_SIMPLE_GAS);
  const [isRecognizingOCR, setIsRecognizingOCR] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  // Auto-save indicator effect when expense fields change
  useEffect(() => {
    setDraftSavedTick(false);
    const t = setTimeout(() => setDraftSavedTick(true), 450);
    return () => clearTimeout(t);
  }, [title, amount, paidBy, splitTypeLabel]);

  // Add a guest member without requiring account signup
  const handleAddGuestMember = (name) => {
    const clean = name.trim();
    if (!clean) return;
    const id = clean.toLowerCase().replace(/[^a-z0-9]/g, '') + '_' + Date.now().toString().slice(-3);
    if (members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
      showToast(`${clean} is already in Vallarta`);
      return;
    }
    const newMember = {
      id,
      name: clean,
      isGuest: true,
    };
    setMembers((prev) => [...prev, newMember]);
    showToast(`Added ${clean} as Guest`);
  };

  // Open an actual expense item
  const openExpenseDetail = (expenseId) => {
    setSelectedExpenseId(expenseId);
    setIsEditingDetailSplit(false);
    setConfirmDeleteId(null);
    setScreen('expense_detail');
  };

  // --- PROTOTYPE 2: VOICE RECORDING LOGIC ---
  useEffect(() => {
    let interval;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const startVoiceSimulation = () => {
    setIsRecording(true);
    setRecordSeconds(0);
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let text = '';
          for (let i = 0; i < event.results.length; i++) {
            text += event.results[i][0].transcript;
          }
          if (text.trim()) setVoiceTranscript(text.trim());
        };
        rec.start();
        recognitionRef.current = rec;
      } catch (e) {}
    }
  };

  const stopAndParseVoice = () => {
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    const lower = voiceTranscript.toLowerCase();
    if (lower.includes('60%') || lower.includes('187') || lower.includes('ana')) {
      setVoiceItems(JSON.parse(JSON.stringify(PRESET_COMPLEX_WIREFRAME)));
    } else {
      setVoiceItems(JSON.parse(JSON.stringify(PRESET_SIMPLE_GAS)));
    }
    setScreen('voice_review');
  };

  // --- PROTOTYPE 3: HANDWRITING CANVAS LOGIC ---
  const redrawCanvas = (strokeList, activeStroke = []) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let y = 44; y < rect.height; y += 38) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(rect.width - 12, y);
      ctx.stroke();
    }

    if (handwritingPresetType === 'simple' && strokeList.length === 0) {
      ctx.fillStyle = '#F4F4F5';
      ctx.font = 'italic 22px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
      ctx.fillText('Car wash   John $45', 24, 65);
      ctx.fillText('Fuel          Me $205', 24, 118);
    } else if (handwritingPresetType === 'complex' && strokeList.length === 0) {
      ctx.fillStyle = '#F4F4F5';
      ctx.font = 'italic 19px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
      ctx.fillText('Fuel', 20, 42);
      ctx.fillText('John $18   Me $187', 20, 72);
      ctx.fillText('Car wash $45', 20, 118);
      ctx.fillText('John 60%', 20, 148);
      ctx.fillText('Ana 20%   Me 20%', 20, 178);
    }

    ctx.strokeStyle = '#1CC29F';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    [...strokeList, activeStroke].forEach((pts) => {
      if (!pts || pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    });

    ctx.restore();
  };

  useEffect(() => {
    if (screen === 'handwriting_pad') {
      redrawCanvas(strokes, currentStroke);
    }
  }, [screen, strokes, currentStroke, handwritingPresetType]);

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handlePointerDown = (e) => {
    setIsDrawing(true);
    setHandwritingPresetType('custom');
    const pt = getCanvasCoords(e);
    setCurrentStroke([pt]);
  };

  const handlePointerMove = (e) => {
    if (!isDrawing) return;
    const pt = getCanvasCoords(e);
    setCurrentStroke((prev) => [...prev, pt]);
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentStroke.length > 0) {
      setStrokes((prev) => [...prev, currentStroke]);
    }
    setCurrentStroke([]);
  };

  const handleRecognizeHandwriting = () => {
    setIsRecognizingOCR(true);
    setTimeout(() => {
      setIsRecognizingOCR(false);
      if (handwritingPresetType === 'complex') {
        setHandwritingItems(JSON.parse(JSON.stringify(PRESET_COMPLEX_WIREFRAME)));
      } else {
        setHandwritingItems(JSON.parse(JSON.stringify(PRESET_SIMPLE_GAS)));
      }
      setScreen('handwriting_review');
    }, 450);
  };

  // --- APPLY ITEMIZED SPLIT BACK TO ADD EXPENSE OR DIRECTLY SAVE ---
  const applyItemizedSplitToExpense = (itemsList, methodBadge) => {
    const total = itemsList.reduce((acc, i) => acc + i.price, 0);

    // If re-splitting an existing expense from Expense Detail screen
    if (editingExpenseId) {
      const updatedShares = {};
      members.forEach((m) => {
        updatedShares[m.id] = itemsList.reduce((sum, item) => sum + (item.splits[m.id] || 0), 0);
      });
      setExpenses((prev) =>
        prev.map((exp) =>
          exp.id === editingExpenseId
            ? {
                ...exp,
                amount: total,
                splitMode: 'Itemized',
                inputMethod: methodBadge,
                shares: updatedShares,
                items: itemsList,
              }
            : exp
        )
      );
      const targetId = editingExpenseId;
      setEditingExpenseId(null);
      setSelectedExpenseId(targetId);
      setScreen('expense_detail');
      showToast(`Updated split via ${methodBadge}`);
      return;
    }

    setAmount(total.toFixed(2));
    setAppliedItems(itemsList);
    setSplitTypeLabel('itemized');
    setAppliedMethodBadge(methodBadge);
    setScreen('add_expense');
    showToast(`Applied ${methodBadge}`);
  };

  // --- SAVE EXPENSE TO GROUP LEDGER & OPEN IT ---
  const handleSaveExpense = () => {
    const numericAmt = parseFloat(amount) || 0;
    if (!title.trim() || numericAmt <= 0) {
      showToast('Enter an expense description and amount');
      return;
    }

    let computedShares = {};
    if (appliedItems) {
      members.forEach((m) => {
        computedShares[m.id] = appliedItems.reduce((sum, item) => sum + (item.splits[m.id] || 0), 0);
      });
    } else {
      const equal = Number((numericAmt / members.length).toFixed(2));
      members.forEach((m, i) => {
        computedShares[m.id] =
          i === members.length - 1 ? Number((numericAmt - equal * (members.length - 1)).toFixed(2)) : equal;
      });
    }

    const newId = 'exp-' + Date.now();
    const newExp = {
      id: newId,
      title: title.trim(),
      category: title.toLowerCase().includes('gas') ? 'gas' : 'general',
      amount: numericAmt,
      paidBy,
      date: 'Dec 6, 2026',
      splitMode: appliedItems ? 'Itemized' : 'Equal',
      inputMethod: appliedItems ? appliedMethodBadge : 'Manual Split',
      shares: computedShares,
      settledMembers: {},
      items: appliedItems,
      comments: [],
    };

    setExpenses((prev) => [newExp, ...prev]);
    setSelectedExpenseId(newId);
    setIsEditingDetailSplit(false);
    setScreen('expense_detail');
    showToast('Expense saved! Viewing details.');
  };

  // Toggle individual share settled status inside Expense Detail
  const toggleMemberSettledOnExpense = (expenseId, memberId) => {
    setExpenses((prev) =>
      prev.map((exp) => {
        if (exp.id !== expenseId) return exp;
        const current = Boolean(exp.settledMembers?.[memberId]);
        return {
          ...exp,
          settledMembers: {
            ...(exp.settledMembers || {}),
            [memberId]: !current,
          },
        };
      })
    );
  };

  // Add comment on an expense
  const handleAddComment = (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !selectedExpenseId) return;
    setExpenses((prev) =>
      prev.map((exp) =>
        exp.id === selectedExpenseId
          ? {
              ...exp,
              comments: [
                ...(exp.comments || []),
                {
                  id: 'c-' + Date.now(),
                  author: 'You',
                  text: newCommentText.trim(),
                  time: 'Just now',
                },
              ],
            }
          : exp
      )
    );
    setNewCommentText('');
  };

  // Delete an expense
  const handleDeleteExpense = (expenseId) => {
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    setConfirmDeleteId(null);
    setSelectedExpenseId(null);
    setScreen('group');
    showToast('Expense deleted & balances updated');
  };

  // Calculate net group balances accounting for individual settled shares
  const balancesByMember = useMemo(() => {
    const net = {};
    members.forEach((m) => (net[m.id] = 0));
    expenses.forEach((exp) => {
      Object.entries(exp.shares).forEach(([mId, shareAmt]) => {
        if (mId === exp.paidBy) return;
        const isSettled = Boolean(exp.settledMembers?.[mId]);
        if (!isSettled && shareAmt > 0) {
          net[exp.paidBy] = (net[exp.paidBy] || 0) + shareAmt;
          net[mId] = (net[mId] || 0) - shareAmt;
        }
      });
    });
    return net;
  }, [expenses, members]);

  const selectedExpense = useMemo(
    () => expenses.find((e) => e.id === selectedExpenseId) || null,
    [expenses, selectedExpenseId]
  );

  // Start inline editing inside Expense Detail
  const beginEditingExpenseDetail = (exp) => {
    if (exp.items && exp.items.length > 0) {
      setDetailEditItems(JSON.parse(JSON.stringify(exp.items)));
    } else {
      const pcts = {};
      members.forEach((m) => {
        pcts[m.id] = exp.amount > 0 ? Number((((exp.shares[m.id] || 0) / exp.amount) * 100).toFixed(1)) : 0;
      });
      setDetailEditItems([
        {
          id: 'single-item-' + exp.id,
          name: exp.title,
          price: exp.amount,
          mode: exp.splitMode === 'Equal' ? 'Equal' : 'Amount',
          splits: { ...exp.shares },
          percentages: pcts,
        },
      ]);
    }
    setIsEditingDetailSplit(true);
  };

  const saveInlineDetailEdit = () => {
    if (!selectedExpense) return;
    const total = detailEditItems.reduce((s, i) => s + i.price, 0);
    const updatedShares = {};
    members.forEach((m) => {
      updatedShares[m.id] = detailEditItems.reduce((sum, item) => sum + (item.splits[m.id] || 0), 0);
    });
    const hasMultipleItems = detailEditItems.length > 1;
    setExpenses((prev) =>
      prev.map((exp) =>
        exp.id === selectedExpense.id
          ? {
              ...exp,
              amount: total,
              splitMode: hasMultipleItems ? 'Itemized' : detailEditItems[0].mode,
              shares: updatedShares,
              items: hasMultipleItems ? detailEditItems : null,
            }
          : exp
      )
    );
    setIsEditingDetailSplit(false);
    showToast('Expense split updated');
  };

  return (
    <div className="min-h-screen bg-[#0A0C0E] text-zinc-100 flex flex-col items-center justify-start py-4 px-3 font-sans selection:bg-[#1CC29F] selection:text-black">
      {/* --- CLEAN PROTOTYPE SWITCHER PILL BAR --- */}
      <div className="w-full max-w-2xl bg-[#16191E] border border-white/10 rounded-2xl px-3.5 py-2.5 mb-4 shadow-xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-[#1CC29F]" />
          <span className="text-xs font-bold text-white tracking-tight">
            Splitwise Redesign · Team Mewtwo
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditingExpenseId(null);
              setScreen('group');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
              screen === 'group' || screen === 'expense_detail'
                ? 'bg-white/10 border-white/25 text-white'
                : 'bg-[#121417] border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            Vallarta Group
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpenseId(null);
              setTitle('Car Gas');
              setAmount('250.00');
              setAppliedItems(null);
              setSplitTypeLabel('equally');
              setScreen('receipt_review');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors ${
              screen.startsWith('receipt')
                ? 'bg-[#1CC29F]/20 border-[#1CC29F] text-[#1CC29F]'
                : 'bg-[#121417] border-white/10 text-zinc-300 hover:border-white/25'
            }`}
          >
            <Camera className="w-3 h-3" /> Prototype 1: AI Receipt
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpenseId(null);
              setTitle('Car Gas');
              setAmount('250.00');
              setAppliedItems(null);
              setSplitTypeLabel('equally');
              setScreen('voice_record');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors ${
              screen.startsWith('voice')
                ? 'bg-[#1CC29F]/20 border-[#1CC29F] text-[#1CC29F]'
                : 'bg-[#121417] border-white/10 text-zinc-300 hover:border-white/25'
            }`}
          >
            <Mic className="w-3 h-3" /> Prototype 2: Voice Entry
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpenseId(null);
              setTitle('Car Gas');
              setAmount('250.00');
              setAppliedItems(null);
              setSplitTypeLabel('equally');
              setScreen('handwriting_pad');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors ${
              screen.startsWith('handwriting')
                ? 'bg-[#1CC29F]/20 border-[#1CC29F] text-[#1CC29F]'
                : 'bg-[#121417] border-white/10 text-zinc-300 hover:border-white/25'
            }`}
          >
            <PenTool className="w-3 h-3" /> Prototype 3: Handwriting
          </button>
        </div>
      </div>

      {/* --- CENTERED MOBILE DEVICE SHELL (390px x 812px) --- */}
      <div className="relative w-full max-w-[390px] h-[812px] bg-[#121417] rounded-[44px] border-[6px] border-[#262A32] shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col">
        {/* Status Bar */}
        <div className="px-6 pt-3 pb-1.5 flex items-center justify-between text-[12px] font-semibold text-zinc-200 select-none bg-[#121417] z-20">
          <span>4:05</span>
          <div className="w-24 h-5 bg-black rounded-full mx-auto" />
          <div className="flex items-center gap-1.5 text-zinc-300">
            <Wifi className="w-3.5 h-3.5" />
            <div className="flex items-center gap-0.5">
              <span className="text-[10px]">51</span>
              <Battery className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Toast Notification inside Phone */}
        {toastMessage && (
          <div className="absolute top-12 left-4 right-4 z-50 bg-[#1B2B27] border border-[#1CC29F]/50 text-[#A7F3D0] px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1CC29F] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* SCREEN 0: GROUP VIEW ("Vallarta" Trip)                        */}
        {/* ============================================================ */}
        {screen === 'group' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Top Group Header */}
            <div className="px-4 pt-2 pb-3.5 bg-gradient-to-b from-[#1A2623] to-[#121417] border-b border-white/10">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-300 font-bold text-lg">
                    ✈️
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white leading-tight">Vallarta</h2>
                    <p className="text-xs text-zinc-400">{members.length} participants · Trip</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScreen('settle_up')}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1CC29F]/15 border border-[#1CC29F]/40 text-xs font-semibold text-[#1CC29F] hover:bg-[#1CC29F]/25"
                  >
                    Settle up
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGroupAddMember((v) => !v)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1C1F24] border border-white/15 text-xs font-medium text-zinc-200 flex items-center gap-1 hover:bg-white/5"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#1CC29F]" /> + Guest
                  </button>
                </div>
              </div>

              {/* Add Guest Inline Drawer */}
              {showGroupAddMember && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddGuestMember(newGuestInput);
                    setNewGuestInput('');
                    setShowGroupAddMember(false);
                  }}
                  className="mb-3 bg-[#121417] p-2.5 rounded-xl border border-[#1CC29F]/40 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newGuestInput}
                    onChange={(e) => setNewGuestInput(e.target.value)}
                    placeholder="Enter name (no Splitwise account needed)"
                    className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#1CC29F] text-[#071D18] text-xs font-bold"
                  >
                    Add
                  </button>
                </form>
              )}

              {/* Net Balance Summary Card */}
              <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3">
                <div className="text-xs text-zinc-400 mb-0.5">Your group standing</div>
                {balancesByMember.you >= 0 ? (
                  <div className="text-base font-bold text-[#1CC29F]">
                    Overall, you are owed ${balancesByMember.you.toFixed(2)}
                  </div>
                ) : (
                  <div className="text-base font-bold text-amber-400">
                    Overall, you owe ${Math.abs(balancesByMember.you).toFixed(2)}
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-white/5 flex flex-wrap gap-1.5">
                  {members
                    .filter((m) => m.id !== 'you')
                    .map((m) => {
                      const val = balancesByMember[m.id] || 0;
                      return (
                        <span
                          key={m.id}
                          className="text-[11px] px-2 py-0.5 rounded-lg bg-[#121417] border border-white/10 text-zinc-300"
                        >
                          {m.name}:{' '}
                          <strong className={val < 0 ? 'text-[#1CC29F]' : val > 0 ? 'text-amber-300' : 'text-zinc-400'}>
                            {val < 0
                              ? `owes $${Math.abs(val).toFixed(2)}`
                              : val > 0
                              ? `owed $${val.toFixed(2)}`
                              : 'settled'}
                          </strong>
                        </span>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Interactive Expense Feed (Tap any expense to open Expense Detail) */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span>Expenses (tap to inspect or settle items)</span>
                <span className="text-[#1CC29F] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Free Unlimited
                </span>
              </div>

              {expenses.map((exp) => {
                const payerName = members.find((m) => m.id === exp.paidBy)?.name || 'You';
                const youShare = exp.shares.you || 0;
                const nonPayerMembers = members.filter((m) => m.id !== exp.paidBy && (exp.shares[m.id] || 0) > 0);
                const settledCount = nonPayerMembers.filter((m) => exp.settledMembers?.[m.id]).length;
                const allSettled = nonPayerMembers.length > 0 && settledCount === nonPayerMembers.length;

                // Calculate remaining unsettled contribution for "You"
                let youNetOnExpense = 0;
                if (exp.paidBy === 'you') {
                  youNetOnExpense = nonPayerMembers.reduce(
                    (sum, m) => sum + (exp.settledMembers?.[m.id] ? 0 : exp.shares[m.id] || 0),
                    0
                  );
                } else {
                  youNetOnExpense = exp.settledMembers?.you ? 0 : -youShare;
                }

                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => openExpenseDetail(exp.id)}
                    className="w-full text-left bg-[#1C1F24] hover:bg-[#23272E] border border-white/10 hover:border-[#1CC29F]/40 rounded-2xl p-3.5 flex items-center justify-between transition-all group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                        <ExpenseCategoryIcon category={exp.category} title={exp.title} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-white truncate group-hover:text-[#1CC29F] transition-colors">
                            {exp.title}
                          </span>
                          {allSettled && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-[#1CC29F] border border-[#1CC29F]/30 shrink-0">
                              Settled
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 truncate">
                          {payerName} paid ${exp.amount.toFixed(2)} · {exp.splitMode}
                        </div>
                        {exp.items && (
                          <div className="text-[11px] text-[#1CC29F] mt-0.5 truncate">
                            {exp.items.map((i) => `${i.name} ($${i.price})`).join(' + ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 pl-2">
                      {allSettled ? (
                        <div className="text-xs font-semibold text-zinc-500">All paid</div>
                      ) : (
                        <>
                          <div className="text-[11px] text-zinc-400">
                            {youNetOnExpense >= 0 ? 'you lent' : 'you borrowed'}
                          </div>
                          <div
                            className={`text-sm font-bold ${
                              youNetOnExpense >= 0 ? 'text-[#1CC29F]' : 'text-amber-400'
                            }`}
                          >
                            ${Math.abs(youNetOnExpense).toFixed(2)}
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Floating + Add Expense CTA */}
            <div className="px-4 py-3 bg-gradient-to-t from-[#121417] via-[#121417] to-transparent">
              <button
                type="button"
                onClick={() => {
                  setEditingExpenseId(null);
                  setTitle('Car Gas');
                  setAmount('250.00');
                  setAppliedItems(null);
                  setSplitTypeLabel('equally');
                  setAppliedMethodBadge('Manual Split');
                  setScreen('add_expense');
                }}
                className="w-full py-3 rounded-2xl bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] font-bold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" /> Add expense
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SCREEN 0B: EXPENSE DETAIL SCREEN (Inspect, Settle, Edit)     */}
        {/* ============================================================ */}
        {screen === 'expense_detail' && selectedExpense && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingDetailSplit(false);
                    setScreen('group');
                  }}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-base font-semibold text-white">Expense details</h2>
              </div>
              <div className="flex items-center gap-1.5">
                {!isEditingDetailSplit && (
                  <button
                    type="button"
                    onClick={() => beginEditingExpenseDetail(selectedExpense)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1C1F24] border border-white/15 text-xs font-medium text-[#1CC29F] hover:bg-white/5 flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Split
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedExpense.id)}
                  className="p-1.5 rounded-xl bg-[#1C1F24] border border-white/10 text-zinc-400 hover:text-rose-400"
                  title="Delete expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Delete Confirmation Banner */}
            {confirmDeleteId === selectedExpense.id && (
              <div className="mx-4 mt-3 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-2">
                <span className="text-xs text-rose-200 font-medium">Delete this expense permanently?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-xs text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(selectedExpense.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-xs font-bold"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {/* Hero Summary Card */}
              <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      <ExpenseCategoryIcon category={selectedExpense.category} title={selectedExpense.title} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white leading-snug">{selectedExpense.title}</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Added on {selectedExpense.date} · Vallarta
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex items-baseline justify-between">
                  <div>
                    <div className="text-2xl font-extrabold text-white">
                      ${selectedExpense.amount.toFixed(2)}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Paid by{' '}
                      <strong className="text-zinc-200">
                        {members.find((m) => m.id === selectedExpense.paidBy)?.name || 'You'}
                      </strong>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#1CC29F]/15 text-[#1CC29F] border border-[#1CC29F]/30">
                    {selectedExpense.inputMethod || selectedExpense.splitMode}
                  </span>
                </div>
              </div>

              {/* Inline Split Editor Mode */}
              {isEditingDetailSplit ? (
                <div className="bg-[#16191E] border border-[#1CC29F]/40 rounded-2xl p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1CC29F]">Edit Split Breakdown</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingDetailSplit(false)}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                  <ItemizedSplitEditor
                    items={detailEditItems}
                    setItems={setDetailEditItems}
                    members={members}
                    onAddGuest={handleAddGuestMember}
                    totalExpense={selectedExpense.amount}
                    secondaryActionLabel="Cancel"
                    onSecondaryAction={() => setIsEditingDetailSplit(false)}
                    onApply={saveInlineDetailEdit}
                  />
                </div>
              ) : (
                <>
                  {/* Itemized Line Items (if itemized) */}
                  {selectedExpense.items && selectedExpense.items.length > 0 && (
                    <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Itemized Receipt Breakdown
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {selectedExpense.items.length} items
                        </span>
                      </div>
                      <div className="divide-y divide-white/5">
                        {selectedExpense.items.map((item) => (
                          <div key={item.id} className="py-2.5 first:pt-1 last:pb-1">
                            <div className="flex justify-between text-sm font-semibold text-white">
                              <span>{item.name}</span>
                              <span>${item.price.toFixed(2)}</span>
                            </div>
                            <div className="text-xs text-zinc-400 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                              {members
                                .filter((m) => (item.splits[m.id] || 0) > 0)
                                .map((m) => (
                                  <span key={m.id}>
                                    {m.name}: <strong className="text-zinc-200">${item.splits[m.id].toFixed(2)}</strong>
                                  </span>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Per-Person Shares & Individual Item/Share Settlement Toggles */}
                  <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Participant Shares &amp; Settlement
                      </span>
                      <span className="text-[11px] text-zinc-400">Tap to settle individual share</span>
                    </div>

                    <div className="space-y-2">
                      {members.map((m) => {
                        const shareAmt = selectedExpense.shares[m.id] || 0;
                        if (shareAmt <= 0 && m.id !== selectedExpense.paidBy) return null;
                        const isPayer = m.id === selectedExpense.paidBy;
                        const isSettled = Boolean(selectedExpense.settledMembers?.[m.id]);

                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between bg-[#121417] border border-white/10 rounded-xl px-3 py-2.5"
                          >
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-white">{m.name}</span>
                                {m.isGuest && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                    Guest
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-zinc-400">
                                {isPayer
                                  ? `Paid $${selectedExpense.amount.toFixed(2)} · Share $${shareAmt.toFixed(2)}`
                                  : `Owes $${shareAmt.toFixed(2)}`}
                              </div>
                            </div>

                            {isPayer ? (
                              <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white/5 text-zinc-400">
                                Payer
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleMemberSettledOnExpense(selectedExpense.id, m.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                  isSettled
                                    ? 'bg-[#1CC29F]/20 border-[#1CC29F] text-[#1CC29F]'
                                    : 'bg-[#1C1F24] border-white/20 text-zinc-200 hover:border-[#1CC29F]'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                {isSettled ? 'Settled' : 'Mark Settled'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Re-split with Smart Prototypes Quick Bar */}
                  <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3">
                    <div className="text-[11px] text-zinc-400 mb-2">Re-split this expense using:</div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpenseId(selectedExpense.id);
                          setScreen('receipt_review');
                        }}
                        className="py-2 px-2 rounded-xl bg-[#121417] hover:bg-purple-500/15 border border-white/10 text-[11px] font-medium text-purple-300 flex items-center justify-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5" /> AI Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpenseId(selectedExpense.id);
                          setScreen('voice_record');
                        }}
                        className="py-2 px-2 rounded-xl bg-[#121417] hover:bg-[#1CC29F]/15 border border-white/10 text-[11px] font-medium text-[#1CC29F] flex items-center justify-center gap-1"
                      >
                        <Mic className="w-3.5 h-3.5" /> Voice
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpenseId(selectedExpense.id);
                          setScreen('handwriting_pad');
                        }}
                        className="py-2 px-2 rounded-xl bg-[#121417] hover:bg-sky-500/15 border border-white/10 text-[11px] font-medium text-sky-300 flex items-center justify-center gap-1"
                      >
                        <PenTool className="w-3.5 h-3.5" /> Handwriting
                      </button>
                    </div>
                  </div>

                  {/* Notes & Comments Section */}
                  <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                      <MessageSquare className="w-3.5 h-3.5" /> Notes &amp; Comments (
                      {(selectedExpense.comments || []).length})
                    </div>

                    {(selectedExpense.comments || []).length > 0 ? (
                      <div className="space-y-2">
                        {selectedExpense.comments.map((c) => (
                          <div key={c.id} className="bg-[#121417] rounded-xl p-2.5 border border-white/5 text-xs">
                            <div className="flex justify-between text-[11px] text-zinc-400 mb-0.5">
                              <strong className="text-zinc-200">{c.author}</strong>
                              <span>{c.time}</span>
                            </div>
                            <p className="text-zinc-300">{c.text}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500">No comments yet.</p>
                    )}

                    <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        placeholder="Add a note (e.g., tip or receipt note)..."
                        className="flex-1 bg-[#121417] border border-white/15 focus:border-[#1CC29F] rounded-xl px-3 py-2 text-xs text-white outline-none"
                      />
                      <button
                        type="submit"
                        className="p-2 rounded-xl bg-[#1CC29F] text-[#071D18] hover:bg-[#17A587]"
                        aria-label="Send comment"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SCREEN 0C: SETTLE UP & BALANCES VIEW                         */}
        {/* ============================================================ */}
        {screen === 'settle_up' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden">
            <div className="flex items-center gap-3 mb-4">
              <button
                type="button"
                onClick={() => setScreen('group')}
                className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-white">Settle up · Vallarta</h2>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              <p className="text-xs text-zinc-400">
                Record external payments (Venmo, Zelle, Cash) or mark individual expenses settled.
              </p>
              {members
                .filter((m) => m.id !== 'you')
                .map((m) => {
                  const net = balancesByMember[m.id] || 0;
                  return (
                    <div
                      key={m.id}
                      className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3.5 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{m.name}</div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {net < 0
                            ? `${m.name} owes you $${Math.abs(net).toFixed(2)}`
                            : net > 0
                            ? `You owe ${m.name} $${net.toFixed(2)}`
                            : 'All settled up!'}
                        </div>
                      </div>
                      {Math.abs(net) > 0.01 && (
                        <button
                          type="button"
                          onClick={() => {
                            setExpenses((prev) =>
                              prev.map((exp) => ({
                                ...exp,
                                settledMembers: {
                                  ...(exp.settledMembers || {}),
                                  [m.id]: true,
                                  you: exp.paidBy === m.id ? true : exp.settledMembers?.you,
                                },
                              }))
                            );
                            showToast(`Recorded full settlement with ${m.name}`);
                          }}
                          className="px-3 py-2 rounded-xl bg-[#1CC29F] text-[#071D18] text-xs font-bold"
                        >
                          Record Payment
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SCREEN 1: ADD EXPENSE (Hub for All 3 Prototypes)             */}
        {/* ============================================================ */}
        {screen === 'add_expense' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            <div>
              {/* Top Header */}
              <div className="px-4 py-3 flex items-center justify-between border-b border-white/5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen('group')}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                    aria-label="Back to group"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-semibold text-white">Add expense</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-zinc-400 flex items-center gap-1 bg-white/5 px-2 py-1 rounded-full">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        draftSavedTick ? 'bg-[#1CC29F]' : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    {draftSavedTick ? 'Draft saved' : 'Saving...'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveExpense}
                    className="p-2 rounded-xl bg-[#1CC29F]/15 hover:bg-[#1CC29F]/25 text-[#1CC29F] transition-colors"
                    aria-label="Save expense"
                  >
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              {/* "With you and: All of Vallarta" Pill */}
              <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-sm">
                <span className="text-zinc-400">With</span>
                <strong className="text-white">you</strong>
                <span className="text-zinc-400">and:</span>
                <button
                  type="button"
                  onClick={() => setScreen('group')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1C1F24] border border-white/15 text-xs font-medium text-zinc-200 hover:border-white/30"
                >
                  <span className="w-4 h-4 rounded bg-orange-500/30 text-orange-300 flex items-center justify-center text-[10px]">
                    ✈️
                  </span>
                  All of Vallarta ({members.length})
                </button>
              </div>

              {/* Description & Amount Inputs */}
              <div className="px-5 pt-6 pb-4 space-y-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-400/30 flex items-center justify-center text-pink-300 shrink-0">
                    <Car className="w-6 h-6" />
                  </div>
                  <div className="flex-1 border-b border-white/20 focus-within:border-[#1CC29F] pb-1.5 transition-colors">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Enter a description"
                      className="w-full bg-transparent text-lg font-medium text-white outline-none placeholder:text-zinc-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#1C1F24] border border-white/15 flex items-center justify-center text-zinc-300 font-bold text-xl shrink-0">
                    $
                  </div>
                  <div className="flex-1 border-b border-white/20 focus-within:border-[#1CC29F] pb-1.5 transition-colors">
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-transparent text-3xl font-bold text-white outline-none placeholder:text-zinc-600"
                    />
                  </div>
                </div>

                {/* "Paid by [you] and split [equally / itemized]" */}
                <div className="pt-1 flex flex-wrap items-center justify-center gap-2 text-sm text-zinc-300">
                  <span>Paid by</span>
                  <select
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-[#1C1F24] border border-white/20 text-white font-semibold outline-none focus:border-[#1CC29F]"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#1C1F24]">
                        {m.id === 'you' ? 'you' : m.name}
                      </option>
                    ))}
                  </select>
                  <span>and split</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (appliedItems) {
                        setScreen('receipt_assign');
                      } else {
                        setSplitTypeLabel((prev) => (prev === 'equally' ? 'unequally' : 'equally'));
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl border font-semibold transition-colors ${
                      appliedItems
                        ? 'bg-[#1CC29F]/20 border-[#1CC29F] text-[#1CC29F]'
                        : 'bg-[#1C1F24] border-white/20 text-white hover:border-[#1CC29F]'
                    }`}
                  >
                    {splitTypeLabel}
                  </button>
                </div>

                {/* Summary Card if an Itemized Split has been Applied */}
                {appliedItems && (
                  <div className="bg-[#1C1F24] border border-[#1CC29F]/40 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#1CC29F] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" /> {appliedMethodBadge} Ready
                      </span>
                      <button
                        type="button"
                        onClick={() => setScreen('receipt_assign')}
                        className="text-[11px] text-zinc-400 underline hover:text-white"
                      >
                        Edit items
                      </button>
                    </div>
                    <div className="space-y-1 text-xs text-zinc-300">
                      {appliedItems.map((item) => (
                        <div key={item.id} className="flex justify-between">
                          <span>
                            {item.name} (${item.price.toFixed(2)})
                          </span>
                          <span className="text-zinc-400">
                            {members
                              .filter((m) => (item.splits[m.id] || 0) > 0)
                              .map((m) => `${m.name}: $${item.splits[m.id].toFixed(2)}`)
                              .join(', ')}
                          </span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveExpense}
                      className="w-full mt-2 py-2.5 rounded-xl bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] font-bold text-xs transition-colors"
                    >
                      Save Expense &amp; Open Details
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Smart Split Input Toolbar (The 3 Prototypes) */}
            <div className="p-4 border-t border-white/10 bg-[#16191E]">
              <div className="text-[11px] text-zinc-400 mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium text-zinc-300">
                  <Users className="w-3.5 h-3.5 text-orange-400" /> Vallarta
                </span>
                <span>Choose smart split method:</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setScreen('receipt_review')}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#1C1F24] hover:bg-purple-500/15 border border-purple-400/40 text-purple-200 transition-all group"
                >
                  <Camera className="w-5 h-5 text-purple-300 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-semibold">AI Receipt</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('voice_record')}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#1C1F24] hover:bg-[#1CC29F]/15 border border-[#1CC29F]/40 text-emerald-200 transition-all group"
                >
                  <Mic className="w-5 h-5 text-[#1CC29F] group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-semibold">Voice Split</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('handwriting_pad')}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#1C1F24] hover:bg-sky-500/15 border border-sky-400/40 text-sky-200 transition-all group"
                >
                  <PenTool className="w-5 h-5 text-sky-300 group-hover:scale-110 transition-transform" />
                  <span className="text-[11px] font-semibold">Handwriting</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 1 — STEP 1: REVIEW RECEIPT                        */}
        {/* ============================================================ */}
        {screen === 'receipt_review' && (
          <div className="flex-1 flex flex-col justify-between p-4 overflow-hidden">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen(editingExpenseId ? 'expense_detail' : 'add_expense')}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-semibold text-white">Review receipt</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptSource('Camera Roll Import');
                    showToast('Imported receipt photo from Camera Roll');
                  }}
                  className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#1C1F24] border border-white/15 text-zinc-300 hover:text-white flex items-center gap-1"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#1CC29F]" /> Camera Roll
                </button>
              </div>

              <p className="text-xs text-zinc-400 mb-4">
                Source: <span className="text-zinc-200 font-medium">{receiptSource}</span> · Align items inside frame
              </p>

              {/* Stylized Camera Framing Brackets + Paper Receipt */}
              <div className="relative mx-auto w-full max-w-[300px] p-5 my-2">
                <div className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-white rounded-tl-sm" />
                <div className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-white rounded-tr-sm" />
                <div className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-white rounded-bl-sm" />
                <div className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-white rounded-br-sm" />

                <div className="bg-[#ECE8DF] text-[#1D1E20] rounded-sm shadow-2xl p-6 font-mono text-sm relative overflow-hidden">
                  <div className="text-center border-b border-dashed border-zinc-400 pb-3 mb-4">
                    <div className="font-bold text-xs tracking-widest uppercase">PEMEX VALLARTA #402</div>
                    <div className="text-[10px] text-zinc-600 mt-0.5">PUERTO VALLARTA, JAL · 12/06/26</div>
                  </div>

                  <div className="space-y-3 text-[15px] py-2">
                    <div className="flex justify-between">
                      <span>Fuel</span>
                      <span className="font-semibold">$205.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Car wash</span>
                      <span className="font-semibold">$45.00</span>
                    </div>
                  </div>

                  <div className="border-t-2 border-zinc-800 mt-5 pt-3 flex justify-between font-bold text-base">
                    <span>Total</span>
                    <span>$250.00</span>
                  </div>

                  <div className="mt-5 text-center text-[10px] text-zinc-500">
                    THANK YOU FOR YOUR VISIT
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setReceiptSource('Retaken Camera Photo');
                  showToast('Receipt recaptured');
                }}
                className="py-3.5 rounded-xl border border-white/20 bg-[#1C1F24] hover:bg-white/5 text-white text-sm font-semibold transition-colors"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceiptItems(JSON.parse(JSON.stringify(PRESET_SIMPLE_GAS)));
                  setScreen('receipt_assign');
                }}
                className="py-3.5 rounded-xl bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all"
              >
                Analyze receipt
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 1 — STEP 2: ASSIGN ITEMS                           */}
        {/* ============================================================ */}
        {screen === 'receipt_assign' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScreen('receipt_review')}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-lg font-semibold text-white">Assign items</h2>
              </div>
              <button
                type="button"
                onClick={() => setReceiptItems(JSON.parse(JSON.stringify(PRESET_COMPLEX_WIREFRAME)))}
                className="text-[11px] text-zinc-400 hover:text-[#1CC29F] underline"
              >
                Multi-split preset
              </button>
            </div>

            <div className="flex-1 overflow-hidden">
              <ItemizedSplitEditor
                items={receiptItems}
                setItems={setReceiptItems}
                members={members}
                onAddGuest={handleAddGuestMember}
                totalExpense={250}
                sourceBadge="OCR extracted 2 items from receipt"
                onApply={() => applyItemizedSplitToExpense(receiptItems, 'Split via AI Receipt')}
              />
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 2 — STEP 1: RECORD VOICE SPLIT                     */}
        {/* ============================================================ */}
        {screen === 'voice_record' && (
          <div className="flex-1 flex flex-col justify-between p-4 overflow-hidden">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsRecording(false);
                    setScreen(editingExpenseId ? 'expense_detail' : 'add_expense');
                  }}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-lg font-semibold text-white">Record split</h2>
              </div>

              <div className="flex items-center gap-3 pb-3 border-b border-white/15">
                <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-400/30 flex items-center justify-center text-pink-300">
                  <Car className="w-5 h-5" />
                </div>
                <div className="text-base font-semibold text-white">
                  {title || 'Car Gas'} · <span className="text-[#1CC29F]">${Number(amount || 250).toFixed(0)}</span>
                </div>
              </div>

              <div className="my-5 flex flex-col items-center">
                <div className="h-20 flex items-center justify-center gap-1.5 px-4">
                  {[24, 42, 64, 38, 76, 52, 84, 46, 68, 34, 58, 72, 40, 60, 30, 48, 26].map((h, idx) => (
                    <div
                      key={idx}
                      style={{
                        height: isRecording
                          ? `${Math.max(16, (h + ((recordSeconds * 19 + idx * 13) % 35)) % 82)}px`
                          : `${h * 0.75}px`,
                      }}
                      className={`w-1.5 rounded-full bg-[#1CC29F] transition-all duration-300 ${
                        isRecording ? 'opacity-100' : 'opacity-80'
                      }`}
                    />
                  ))}
                </div>

                <div className="text-2xl font-mono font-bold text-white mt-2 tracking-wider">
                  00:{recordSeconds.toString().padStart(2, '0')}
                </div>

                <div className="w-full mt-4 bg-[#1C1F24] border border-white/15 rounded-full p-1.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRecording(false);
                      setScreen(editingExpenseId ? 'expense_detail' : 'add_expense');
                    }}
                    className="px-4 py-2 text-xs text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Slide left to cancel
                  </button>

                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startVoiceSimulation}
                      className="px-3.5 py-2 rounded-full bg-[#1CC29F]/20 border border-[#1CC29F] text-[#1CC29F] text-xs font-bold flex items-center gap-1"
                    >
                      <Mic className="w-3.5 h-3.5" /> Speak
                    </button>
                  ) : (
                    <span className="text-xs text-[#1CC29F] font-medium animate-pulse">Listening...</span>
                  )}

                  <button
                    type="button"
                    onClick={stopAndParseVoice}
                    className="w-10 h-10 rounded-full bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] flex items-center justify-center shadow-md"
                    title="Stop & Parse Voice"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Recognized speech transcript:</span>
                  <span className="text-[#1CC29F]">Editable</span>
                </div>
                <textarea
                  rows={3}
                  value={voiceTranscript}
                  onChange={(e) => setVoiceTranscript(e.target.value)}
                  className="w-full bg-[#1C1F24] border border-white/15 focus:border-[#1CC29F] rounded-2xl p-3 text-sm text-zinc-100 leading-relaxed outline-none resize-none"
                />

                <div className="pt-1 space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Sample Voice Instructions:
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setVoiceTranscript('John owes 45 dollars for the car wash. The rest is mine.')
                    }
                    className="w-full text-left text-[11px] p-2 rounded-xl bg-[#1C1F24]/70 hover:bg-[#1C1F24] border border-white/10 text-zinc-300"
                  >
                    &ldquo;John owes 45 dollars for the car wash. The rest is mine.&rdquo;
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVoiceTranscript(
                        'For fuel, John pays $18 and I pay $187. For the $45 car wash, John pays 60%, Ana 20%, and I pay 20%.'
                      )
                    }
                    className="w-full text-left text-[11px] p-2 rounded-xl bg-[#1C1F24]/70 hover:bg-[#1C1F24] border border-white/10 text-zinc-300"
                  >
                    &ldquo;For fuel, John pays $18 &amp; I pay $187. Car wash: John 60%, Ana 20%, I pay 20%.&rdquo;
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={stopAndParseVoice}
              className="w-full py-3.5 rounded-xl bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] text-sm font-bold shadow-lg shadow-emerald-500/20"
            >
              Parse voice instruction
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 2 — STEP 2: REVIEW VOICE ENTRY                     */}
        {/* ============================================================ */}
        {screen === 'voice_review' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden">
            <div className="flex items-center gap-3 mb-3">
              <button
                type="button"
                onClick={() => setScreen('voice_record')}
                className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-white">Review voice entry</h2>
            </div>

            <div className="flex-1 overflow-hidden">
              <ItemizedSplitEditor
                items={voiceItems}
                setItems={setVoiceItems}
                members={members}
                onAddGuest={handleAddGuestMember}
                totalExpense={250}
                sourceBadge={`Heard: "${voiceTranscript.slice(0, 34)}..."`}
                secondaryActionLabel="Record again"
                onSecondaryAction={() => setScreen('voice_record')}
                onApply={() => applyItemizedSplitToExpense(voiceItems, 'Split via Voice')}
              />
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 3 — STEP 1: WRITE SPLIT PAD                        */}
        {/* ============================================================ */}
        {screen === 'handwriting_pad' && (
          <div className="flex-1 flex flex-col justify-between p-4 overflow-hidden">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen(editingExpenseId ? 'expense_detail' : 'add_expense')}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-semibold text-white">Write split</h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStrokes([]);
                      setHandwritingPresetType('simple');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#1C1F24] border border-white/15 text-zinc-300 hover:text-[#1CC29F]"
                  >
                    Sample 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStrokes([]);
                      setHandwritingPresetType('complex');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#1C1F24] border border-white/15 text-zinc-300 hover:text-[#1CC29F]"
                  >
                    Sample 2
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pb-3 border-b border-white/15 mb-4">
                <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-400/30 flex items-center justify-center text-pink-300">
                  <Car className="w-5 h-5" />
                </div>
                <div className="text-base font-semibold text-white">
                  {title || 'Car Gas'} · <span className="text-[#1CC29F]">${Number(amount || 250).toFixed(0)}</span>
                </div>
              </div>

              <div className="relative w-full h-[240px] bg-[#181B20] border-2 border-white/25 rounded-2xl overflow-hidden touch-none">
                <canvas
                  ref={canvasRef}
                  onMouseDown={handlePointerDown}
                  onMouseMove={handlePointerMove}
                  onMouseUp={handlePointerUp}
                  onMouseLeave={handlePointerUp}
                  onTouchStart={handlePointerDown}
                  onTouchMove={handlePointerMove}
                  onTouchEnd={handlePointerUp}
                  className="w-full h-full cursor-crosshair block"
                />
                <span className="absolute bottom-2 right-3 text-[10px] text-zinc-500 pointer-events-none">
                  Draw with finger or mouse
                </span>
              </div>

              <div className="flex items-center justify-around py-3">
                <button
                  type="button"
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  className="flex items-center gap-1.5 text-sm text-zinc-300 hover:text-white px-4 py-1.5 rounded-lg hover:bg-white/5"
                >
                  <RotateCcw className="w-4 h-4" /> Undo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStrokes([]);
                    setHandwritingPresetType('custom');
                  }}
                  className="flex items-center gap-1.5 text-sm text-zinc-300 hover:text-white px-4 py-1.5 rounded-lg hover:bg-white/5"
                >
                  <Trash2 className="w-4 h-4" /> Clear
                </button>
              </div>

              <p className="text-center text-xs text-zinc-400">
                Write a name and an amount or percentage.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRecognizeHandwriting}
              disabled={isRecognizingOCR}
              className="w-full py-3.5 rounded-xl bg-[#1CC29F] hover:bg-[#17A587] text-[#071D18] text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all"
            >
              {isRecognizingOCR ? 'Recognizing handwriting...' : 'Recognize'}
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* PROTOTYPE 3 — STEP 2: REVIEW HANDWRITING                     */}
        {/* ============================================================ */}
        {screen === 'handwriting_review' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden">
            <div className="flex items-center gap-3 mb-3">
              <button
                type="button"
                onClick={() => setScreen('handwriting_pad')}
                className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-200"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-white">Review handwriting</h2>
            </div>

            <div className="flex-1 overflow-hidden">
              <ItemizedSplitEditor
                items={handwritingItems}
                setItems={setHandwritingItems}
                members={members}
                onAddGuest={handleAddGuestMember}
                totalExpense={250}
                sourceBadge="Handwriting OCR matched group members"
                secondaryActionLabel="Edit handwriting"
                onSecondaryAction={() => setScreen('handwriting_pad')}
                onApply={() =>
                  applyItemizedSplitToExpense(handwritingItems, 'Split via Handwriting')
                }
              />
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SECONDARY BOTTOM TABS: FRIENDS / ACTIVITY / ACCOUNT          */}
        {/* ============================================================ */}
        {screen === 'friends' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-3">
            <h2 className="text-lg font-bold text-white">Friends &amp; Guests</h2>
            <p className="text-xs text-zinc-400">
              All participants in Vallarta — guests can be added without an account.
            </p>
            {members
              .filter((m) => m.id !== 'you')
              .map((m) => {
                const net = balancesByMember[m.id] || 0;
                return (
                  <div
                    key={m.id}
                    className="bg-[#1C1F24] border border-white/10 rounded-2xl p-3.5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#1CC29F]/15 border border-[#1CC29F]/30 flex items-center justify-center text-sm font-bold text-[#1CC29F]">
                        {m.name[0]}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                          {m.name}
                          {m.isGuest && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                              Guest
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">Vallarta Trip</div>
                      </div>
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        net < 0 ? 'text-[#1CC29F]' : net > 0 ? 'text-amber-400' : 'text-zinc-500'
                      }`}
                    >
                      {net < 0
                        ? `owes you $${Math.abs(net).toFixed(2)}`
                        : net > 0
                        ? `you owe $${net.toFixed(2)}`
                        : 'settled up'}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {screen === 'activity' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-2.5">
            <h2 className="text-lg font-bold text-white">Recent Activity</h2>
            <p className="text-xs text-zinc-400 mb-1">Tap any item to inspect expense details.</p>
            {expenses.map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() => openExpenseDetail(exp.id)}
                className="w-full text-left bg-[#1C1F24] hover:bg-[#23272E] border border-white/10 rounded-2xl p-3 flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold text-white">{exp.title}</div>
                  <div className="text-xs text-zinc-400">
                    ${exp.amount.toFixed(2)} · {exp.inputMethod}
                  </div>
                </div>
                <span className="text-xs text-[#1CC29F] font-medium">View &rarr;</span>
              </button>
            ))}
          </div>
        )}

        {screen === 'account' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-3">
            <h2 className="text-lg font-bold text-white">Account</h2>
            <div className="bg-[#1C1F24] border border-white/10 rounded-2xl p-4 space-y-2">
              <div className="text-sm font-bold text-white">Splitwise Redesign · Team Mewtwo</div>
              <p className="text-xs text-zinc-400">
                Built with unlimited free expense entries, no-account guest support, auto-saved drafts, and smart itemized splitting.
              </p>
            </div>
          </div>
        )}

        {/* Bottom Navigation Bar (Groups, Friends, Activity, Account) */}
        <div className="h-14 bg-[#16191E] border-t border-white/10 grid grid-cols-4 text-[11px] select-none">
          {[
            { id: 'groups', label: 'Groups', icon: Users, target: 'group' },
            { id: 'friends', label: 'Friends', icon: UserPlus, target: 'friends' },
            { id: 'activity', label: 'Activity', icon: Activity, target: 'activity' },
            { id: 'account', label: 'Account', icon: User, target: 'account' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveBottomTab(tab.id);
                  setScreen(tab.target);
                }}
                className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-[#1CC29F] font-semibold' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}