import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Droplets,
  FlaskConical,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Beaker,
  Cable,
  Package,
  Clock,
  CupSoda,
  Search,
  Copy,
  Calculator,
  Plug,
  Upload,
  ScrollText,
  MonitorPlay,
  ArrowLeft,
  GlassWater,
  PartyPopper,
  Zap,
  LogOut,
  RefreshCcw,
  Pipette,
  Minus
} from "lucide-react";

// -----------------------------
// Types
// -----------------------------

type IngredientType = "Syrup" | "Water";

type Ingredient = {
  id: string;
  name: string;
  type: IngredientType;
  notes?: string;
  capacity_g: number;
  low_warning_g: number;
  expiry_minutes: number;
  grace_minutes: number;
  enabled: boolean;
  logoDataUrl?: string; 
};

type HoseLineType = "Unassigned" | "Water" | "Syrup";

type HoseMap = {
  hose: number;
  lineType: HoseLineType;
  ingredientId: string | null;
  carbonationCapable?: boolean;
};

type CupSize = {
  id: string;
  label: string;
  volume_ml: number;
};

type WaterMode = "Still" | "Carbonated";

type RecipeLine = {
  id: string;
  ingredientId: string;
  amount_g: number;
  waterMode?: WaterMode;
};

type ShotConfig = {
  id: string;
  ingredientId: string;
  amount_g: number;
};

type RecipeVariant = {
  id: string;
  cupSizeId: string;
  lines: RecipeLine[];
  allowedShots: ShotConfig[]; 
  enabled: boolean;
};

type Recipe = {
  id: string;
  name: string;
  description?: string;
  variants: RecipeVariant[];
  imageDataUrl?: string;
  isEnabled: boolean; 
};

// -----------------------------
// Constants
// -----------------------------

const REFERENCE_MEDIUM_VOL_ML = 375;

// -----------------------------
// Helpers
// -----------------------------

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(16).slice(2);

const clampInt = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(n)));

const clampNum = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

function formatML(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n.toLocaleString()} mL`;
}

function formatMin(n: number) {
  if (!Number.isFinite(n)) return "—";
  return `${n.toLocaleString()} min`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

// Helper: Resolve display image (Recipe Custom Image -> Syrup Ingredient Logo -> Default Icon)
function getRecipeDisplayImage(recipe: Recipe, ingredients: Ingredient[]) {
    if (recipe.imageDataUrl) return recipe.imageDataUrl;
    
    // Fallback: Find the first syrup ingredient in any variant to use as logo
    if (recipe.variants.length > 0) {
        for (const variant of recipe.variants) {
            for (const line of variant.lines) {
                const ing = ingredients.find(i => i.id === line.ingredientId);
                if (ing && ing.type === "Syrup" && ing.logoDataUrl) {
                    return ing.logoDataUrl;
                }
            }
        }
    }
    return null;
}

const prettyTypeIcon = (t: IngredientType) =>
  t === "Syrup" ? <FlaskConical className="h-4 w-4" /> : <Droplets className="h-4 w-4" />;

const typeBadge = (t: IngredientType) => {
  const base = "rounded-full px-2 py-0.5 text-xs";
  if (t === "Syrup") return <Badge className={base}>Syrup</Badge>;
  return <Badge className={base}>Soda Water</Badge>;
};

// -----------------------------
// DATA PERSISTENCE HOOK
// -----------------------------

function usePersistedState<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error(error);
    }
  }, [key, state]);

  return [state, setState];
}

// -----------------------------
// Seed Data
// -----------------------------

const SODA_WATER_ID = "sodawater";

const SEED_INGREDIENTS: Ingredient[] = [
  {
    id: SODA_WATER_ID,
    name: "Soda Water (Shared)",
    type: "Water",
    notes: "Single shared soda water hose.",
    capacity_g: 20000,
    low_warning_g: 2000,
    expiry_minutes: 240,
    grace_minutes: 60,
    enabled: true,
  },
  {
    id: "pepsimax",
    name: "Pepsi Max Syrup",
    type: "Syrup",
    notes: "Post-mix syrup",
    capacity_g: 6000,
    low_warning_g: 800,
    expiry_minutes: 1440,
    grace_minutes: 180,
    enabled: true,
  },
  {
    id: "vanilla",
    name: "Vanilla Syrup",
    type: "Syrup",
    notes: "Flavor Shot",
    capacity_g: 1500,
    low_warning_g: 200,
    expiry_minutes: 1440,
    grace_minutes: 180,
    enabled: true,
  },
  {
    id: "lime",
    name: "Lime Syrup",
    type: "Syrup",
    notes: "Flavor Shot",
    capacity_g: 1500,
    low_warning_g: 200,
    expiry_minutes: 1440,
    grace_minutes: 180,
    enabled: true,
  },
];

const SEED_HOSES: HoseMap[] = Array.from({ length: 7 }).map((_, i) => {
  const hose = i + 1;
  if (hose === 1) return { hose, lineType: "Water", ingredientId: null, carbonationCapable: true };
  if (hose === 2) return { hose, lineType: "Syrup", ingredientId: "pepsimax" };
  if (hose === 3) return { hose, lineType: "Syrup", ingredientId: "vanilla" };
  if (hose === 4) return { hose, lineType: "Syrup", ingredientId: "lime" };
  return { hose, lineType: "Unassigned", ingredientId: null };
});

const SEED_CUP_SIZES: CupSize[] = [
  { id: "small", label: "Small", volume_ml: 250 },
  { id: "medium", label: "Medium", volume_ml: 375 },
  { id: "large", label: "Large", volume_ml: 500 },
];

const SEED_RECIPES: Recipe[] = [
  {
    id: "r1",
    name: "Pepsi Max",
    description: "Standard Pepsi Max",
    isEnabled: true,
    variants: [
      {
        id: "v1",
        cupSizeId: "medium",
        enabled: true,
        lines: [
          { id: "l1", ingredientId: "pepsimax", amount_g: 60 },
          { id: "l2", ingredientId: SODA_WATER_ID, amount_g: 315, waterMode: "Carbonated" },
        ],
        allowedShots: [
            { id: "s1", ingredientId: "vanilla", amount_g: 15 },
            { id: "s2", ingredientId: "lime", amount_g: 20 },
        ]
      },
    ],
  },
];

// -----------------------------
// Sub-Components
// -----------------------------

const CupSizeRow = ({ cupSize, onUpdate, onDelete }: any) => {
  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Label className="text-xs text-zinc-600">Label</Label>
          <Input
            value={cupSize.label}
            onChange={(e) => onUpdate(cupSize.id, { label: e.target.value })}
            className="mt-1 rounded-xl"
          />
          <div className="mt-3">
            <Label className="text-xs text-zinc-600">Volume (mL)</Label>
            <Input
              type="number"
              inputMode="numeric"
              value={cupSize.volume_ml}
              onChange={(e) =>
                onUpdate(cupSize.id, {
                  volume_ml: clampInt(Number(e.target.value || 0), 0, 10_000),
                })
              }
              className="mt-1 rounded-xl"
            />
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            Display: <span className="font-medium">{formatML(cupSize.volume_ml)}</span>
          </div>
        </div>
        <Button
          variant="destructive"
          size="icon"
          onClick={() => onDelete(cupSize.id)}
          title="Delete cup size"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

function MiniKV({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2">
      <div className="grid h-8 w-8 place-items-center rounded-lg bg-zinc-50 text-zinc-700">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-zinc-500">{k}</div>
        <div className="truncate text-sm font-semibold text-zinc-900">{v}</div>
      </div>
    </div>
  );
}

// -----------------------------
// Main Application
// -----------------------------

export default function SodaMachineApp() {
  const [viewMode, setViewMode] = useState<"admin" | "kiosk">("admin");

  // --- GLOBAL PERSISTED STATE ---
  const [ingredients, setIngredients] = usePersistedState<Ingredient[]>("soda-ingredients", SEED_INGREDIENTS);
  const [hoses, setHoses] = usePersistedState<HoseMap[]>("soda-hoses", SEED_HOSES);
  const [cupSizes, setCupSizes] = usePersistedState<CupSize[]>("soda-cups", SEED_CUP_SIZES);
  const [recipes, setRecipes] = usePersistedState<Recipe[]>("soda-recipes", SEED_RECIPES);

  // --- DATA MIGRATION ---
  useEffect(() => {
      setRecipes(prev => prev.map(r => ({
          ...r,
          variants: r.variants.map(v => ({
              ...v,
              allowedShots: v.allowedShots || []
          }))
      })));
  }, []);

  // --- DISPENSE LOGIC ---
  function dispenseDrink(recipe: Recipe, variantId: string, customShots: Map<string, number>) {
    const variant = recipe.variants.find(v => v.id === variantId);
    if (!variant) return;

    const newIngredients = ingredients.map(ing => {
        let reduction = 0;
        
        // 1. Check Recipe Lines
        const line = variant.lines.find(l => l.ingredientId === ing.id);
        if (line) reduction += line.amount_g;

        // 2. Check Extra Shots
        if (customShots.has(ing.id)) {
            reduction += customShots.get(ing.id)!;
        }

        if (reduction > 0) {
            return {
                ...ing,
                capacity_g: Math.max(0, ing.capacity_g - reduction)
            };
        }
        return ing;
    });

    setIngredients(newIngredients);
    console.log(`Dispensed ${recipe.name}. Inventory updated.`);
  }

  // --- FACTORY RESET ---
  function handleFactoryReset() {
      if (confirm("Are you sure? This will delete all your recipes, ingredients and images and reset to the demo data.")) {
          localStorage.removeItem("soda-ingredients");
          localStorage.removeItem("soda-hoses");
          localStorage.removeItem("soda-cups");
          localStorage.removeItem("soda-recipes");
          window.location.reload();
      }
  }

  return (
      <div className="relative">
          {viewMode === "admin" ? (
              <SodaMachineAdmin 
                ingredients={ingredients} setIngredients={setIngredients}
                hoses={hoses} setHoses={setHoses}
                cupSizes={cupSizes} setCupSizes={setCupSizes}
                recipes={recipes} setRecipes={setRecipes}
                onSwitchToKiosk={() => setViewMode("kiosk")}
                onFactoryReset={handleFactoryReset}
              />
          ) : (
              <KioskView 
                ingredients={ingredients}
                recipes={recipes}
                cupSizes={cupSizes}
                onDispense={dispenseDrink}
                onExitKiosk={() => setViewMode("admin")}
              />
          )}
      </div>
  );
}

// -----------------------------
// KIOSK COMPONENT
// -----------------------------

function KioskView({
    ingredients, recipes, cupSizes, onDispense, onExitKiosk
}: {
    ingredients: Ingredient[],
    recipes: Recipe[],
    cupSizes: CupSize[],
    onDispense: (r: Recipe, vid: string, shots: Map<string, number>) => void,
    onExitKiosk: () => void
}) {
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
    const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
    
    // Store custom amounts for shots: IngredientID -> Grams
    const [shotAmounts, setShotAmounts] = useState<Map<string, number>>(new Map());
    
    // Dispense State
    const [isDispensing, setIsDispensing] = useState(false);
    const [progress, setProgress] = useState(0);

    const availableRecipes = recipes.filter(r => r.isEnabled && r.variants.length > 0);
    const ingredientById = useMemo(() => {
        const m = new Map<string, Ingredient>();
        for (const ing of ingredients) m.set(ing.id, ing);
        return m;
    }, [ingredients]);

    // Quick Dispense
    const handleQuickDispense = (e: React.MouseEvent, r: Recipe, vId: string) => {
        e.stopPropagation();
        setSelectedRecipe(r);
        setSelectedVariantId(vId);
        setShotAmounts(new Map());
        setIsDispensing(true);
        runDispenseCycle(r, vId, new Map());
    };

    // Full Dispense
    const handleFullDispense = () => {
        if (!selectedRecipe || !selectedVariantId) return;
        setIsDispensing(true);
        runDispenseCycle(selectedRecipe, selectedVariantId, shotAmounts);
    };

    const runDispenseCycle = (r: Recipe, vId: string, shots: Map<string, number>) => {
        setProgress(0);
        const interval = setInterval(() => {
            setProgress(prev => {
                if (prev >= 100) {
                    clearInterval(interval);
                    onDispense(r, vId, shots);
                    setTimeout(() => {
                        setIsDispensing(false);
                        setSelectedRecipe(null);
                        setSelectedVariantId(null);
                        setShotAmounts(new Map());
                    }, 1500); 
                    return 100;
                }
                return prev + 2; 
            });
        }, 30);
    };

    const toggleShot = (id: string, baseAmount: number) => {
        setShotAmounts(prev => {
            const next = new Map(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.set(id, baseAmount);
            }
            return next;
        });
    };

    const adjustShotAmount = (id: string, delta: number, baseAmount: number) => {
        setShotAmounts(prev => {
            const next = new Map(prev);
            const current = next.get(id) || 0;
            // Min 0 (removed), Max 3x base amount
            const newVal = Math.max(0, Math.min(baseAmount * 3, current + delta));
            
            if (newVal === 0) {
                next.delete(id);
            } else {
                next.set(id, newVal);
            }
            return next;
        });
    };

    // Helper to get current variant shots
    const currentVariant = selectedRecipe?.variants.find(v => v.id === selectedVariantId);
    const availableShots = currentVariant?.allowedShots || [];

    // Helper to get Display Image (Inherit from Syrup if missing)
    const displayImage = selectedRecipe ? getRecipeDisplayImage(selectedRecipe, ingredients) : null;

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-50 flex flex-col relative">
            {/* Header - Removed text and button */}
            <div className="p-6 flex items-center justify-between border-b border-zinc-800 bg-zinc-900/50 backdrop-blur sticky top-0 z-50 h-16">
            </div>

            {/* Grid */}
            <div className="flex-1 p-6 overflow-y-auto">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pb-20">
                    {availableRecipes.map(recipe => {
                        const cardImage = getRecipeDisplayImage(recipe, ingredients);
                        
                        // SORT VARIANTS BY VOLUME (Small -> Large)
                        const sortedVariants = [...recipe.variants].sort((a, b) => {
                            const volA = cupSizes.find(c => c.id === a.cupSizeId)?.volume_ml || 0;
                            const volB = cupSizes.find(c => c.id === b.cupSizeId)?.volume_ml || 0;
                            return volA - volB;
                        });

                        return (
                            <div key={recipe.id} className="flex flex-col gap-2">
                                {/* Main Card */}
                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => {
                                        setSelectedRecipe(recipe);
                                        // Default to the first (smallest) variant
                                        setSelectedVariantId(sortedVariants[0]?.id || null);
                                        setShotAmounts(new Map());
                                    }}
                                    className="group relative aspect-[4/5] w-full rounded-3xl bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col text-left shadow-2xl hover:border-indigo-500/50 transition-colors"
                                >
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent z-10" />
                                    {cardImage ? (
                                        <img src={cardImage} alt={recipe.name} className="absolute inset-0 h-full w-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                                    ) : (
                                        <div className="absolute inset-0 grid place-items-center opacity-10">
                                            <CupSoda className="h-24 w-24" />
                                        </div>
                                    )}

                                    <div className="relative z-20 mt-auto p-5">
                                        <h3 className="text-2xl font-bold leading-none mb-1 text-white drop-shadow-md">{recipe.name}</h3>
                                        <p className="text-sm text-zinc-200 line-clamp-2 drop-shadow-md">{recipe.description || "Tap to customize"}</p>
                                    </div>
                                </motion.button>

                                {/* Quick Dispense Buttons (Sorted S-M-L) */}
                                <div className="grid grid-cols-3 gap-2">
                                    {sortedVariants.map(v => {
                                        const sizeLabel = cupSizes.find(c => c.id === v.cupSizeId)?.label;
                                        const btnLabel = sizeLabel ? sizeLabel.charAt(0).toUpperCase() : "?"; 
                                        return (
                                            <Button 
                                                key={v.id} 
                                                variant="secondary" 
                                                className="bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-white hover:bg-indigo-600 hover:border-indigo-500 h-10 rounded-xl font-bold"
                                                onClick={(e) => handleQuickDispense(e, recipe, v.id)}
                                            >
                                                {btnLabel}
                                            </Button>
                                        )
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Admin Button - Moved to bottom right */}
            <div className="absolute bottom-6 right-6">
                <Button variant="outline" className="border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 gap-2 shadow-lg" onClick={onExitKiosk}>
                    <LogOut className="h-4 w-4" /> Admin Portal
                </Button>
            </div>

            {/* Customization / Dispense Modal */}
            <Dialog open={!!selectedRecipe} onOpenChange={(v) => !v && !isDispensing && setSelectedRecipe(null)}>
                <DialogContent className="max-w-md bg-zinc-950 border-zinc-800 text-zinc-50 p-0 overflow-hidden gap-0">
                    {isDispensing ? (
                        <div className="p-10 flex flex-col items-center justify-center text-center h-[500px]">
                            {progress < 100 ? (
                                <>
                                    <motion.div 
                                        animate={{ y: [0, 10, 0] }} 
                                        transition={{ repeat: Infinity, duration: 1.5 }}
                                        className="mb-6 h-24 w-24 rounded-full bg-indigo-500/10 grid place-items-center text-indigo-400 border border-indigo-500/20"
                                    >
                                        <GlassWater className="h-10 w-10" />
                                    </motion.div>
                                    <h2 className="text-2xl font-bold mb-2">Dispensing...</h2>
                                    <p className="text-zinc-400 mb-8">Pouring your {selectedRecipe?.name}...</p>
                                    <div className="w-full max-w-xs bg-zinc-900 rounded-full h-2 overflow-hidden">
                                        <motion.div 
                                            className="h-full bg-indigo-500" 
                                            style={{ width: `${progress}%` }} 
                                        />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mb-6 h-24 w-24 rounded-full bg-emerald-500/10 grid place-items-center text-emerald-400 border border-emerald-500/20">
                                        <PartyPopper className="h-10 w-10" />
                                    </div>
                                    <h2 className="text-2xl font-bold mb-2">Enjoy!</h2>
                                    <p className="text-zinc-400">Your drink is ready.</p>
                                </>
                            )}
                        </div>
                    ) : selectedRecipe && (
                        <div className="flex flex-col h-[80vh] md:h-auto">
                            {/* Header Image */}
                            <div className="relative h-48 w-full shrink-0">
                                <div className="absolute inset-0 bg-gradient-to-b from-transparent to-zinc-950 z-10" />
                                {displayImage ? (
                                    <img src={displayImage} className="h-full w-full object-cover opacity-90" />
                                ) : (
                                    <div className="h-full w-full bg-zinc-900 grid place-items-center">
                                        <CupSoda className="h-16 w-16 text-zinc-700" />
                                    </div>
                                )}
                                <div className="absolute bottom-4 left-6 z-20">
                                    <h2 className="text-3xl font-bold text-white drop-shadow-md">{selectedRecipe.name}</h2>
                                    <p className="text-zinc-200 text-sm drop-shadow-md">Customize your drink</p>
                                </div>
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="absolute top-4 right-4 z-30 bg-black/20 hover:bg-black/40 text-white rounded-full"
                                    onClick={() => setSelectedRecipe(null)}
                                >
                                    <ArrowLeft className="h-5 w-5" />
                                </Button>
                            </div>
                            
                            <div className="flex-1 overflow-y-auto p-6 space-y-8">
                                {/* Size Selector */}
                                <div className="space-y-3">
                                    <Label className="text-zinc-500 uppercase text-xs tracking-wider font-bold">Select Size</Label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {/* Sort variants S->L for consistency */}
                                        {[...selectedRecipe.variants]
                                            .sort((a, b) => {
                                                const volA = cupSizes.find(c => c.id === a.cupSizeId)?.volume_ml || 0;
                                                const volB = cupSizes.find(c => c.id === b.cupSizeId)?.volume_ml || 0;
                                                return volA - volB;
                                            })
                                            .map(v => {
                                                const size = cupSizes.find(c => c.id === v.cupSizeId);
                                                const isSelected = selectedVariantId === v.id;
                                                return (
                                                    <button
                                                        key={v.id}
                                                        onClick={() => {
                                                            setSelectedVariantId(v.id);
                                                            setShotAmounts(new Map()); // Reset shots when size changes
                                                        }}
                                                        className={`py-4 px-2 rounded-2xl border transition-all text-sm font-medium flex flex-col items-center justify-center gap-1 ${
                                                            isSelected 
                                                            ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/50" 
                                                            : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"
                                                        }`}
                                                    >
                                                        <div className="text-base font-bold">{size?.label || "Unknown"}</div>
                                                        <div className={`text-xs ${isSelected ? "text-indigo-200" : "text-zinc-500"}`}>{size?.volume_ml} mL</div>
                                                    </button>
                                                )
                                            })
                                        }
                                    </div>
                                </div>

                                {/* Flavor Shots */}
                                <div className="space-y-3">
                                    <Label className="text-zinc-500 uppercase text-xs tracking-wider font-bold">Add Flavor Shot</Label>
                                    {availableShots.length === 0 ? (
                                        <div className="text-sm text-zinc-500 italic p-4 border border-dashed border-zinc-800 rounded-xl text-center">
                                            No add-ons available for this size.
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-3 gap-3">
                                            {availableShots.map(shotConfig => {
                                                const ing = ingredientById.get(shotConfig.ingredientId);
                                                if (!ing || !ing.enabled) return null;
                                                
                                                const currentAmount = shotAmounts.has(ing.id) 
                                                    ? shotAmounts.get(ing.id)! 
                                                    : 0;
                                                const isSelected = currentAmount > 0;
                                                const stepSize = Math.round(shotConfig.amount_g * 0.2); // 20% steps
                                                
                                                return (
                                                    <div 
                                                        key={ing.id}
                                                        className={`rounded-2xl border transition-all flex flex-col items-center p-3 relative overflow-hidden ${
                                                            isSelected 
                                                            ? "bg-emerald-900/20 border-emerald-500" 
                                                            : "bg-zinc-900 border-zinc-800"
                                                        }`}
                                                    >
                                                        {/* Main Click Area */}
                                                        <button
                                                            onClick={() => toggleShot(ing.id, shotConfig.amount_g)}
                                                            className="flex flex-col items-center gap-2 mb-2 w-full"
                                                        >
                                                            {ing.logoDataUrl ? (
                                                                <img src={ing.logoDataUrl} className="h-10 w-10 rounded-full object-cover shadow-sm" />
                                                            ) : (
                                                                <div className={`h-10 w-10 rounded-full grid place-items-center ${isSelected ? "bg-emerald-600 text-white" : "bg-zinc-800 text-zinc-500"}`}>
                                                                    <Zap className="h-5 w-5" />
                                                                </div>
                                                            )}
                                                            <div className="text-center leading-tight">
                                                                <div className={`text-xs font-bold line-clamp-1 ${isSelected ? "text-emerald-400" : "text-zinc-300"}`}>{ing.name}</div>
                                                                <div className={`text-[10px] font-mono mt-0.5 ${isSelected ? "text-emerald-200" : "text-zinc-500"}`}>
                                                                    {isSelected ? `+${currentAmount}g` : "Add"}
                                                                </div>
                                                            </div>
                                                        </button>

                                                        {/* +/- Controls (Only visible when selected) */}
                                                        {isSelected && (
                                                            <div className="flex items-center gap-1 w-full mt-1">
                                                                <button 
                                                                    className="h-6 w-6 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors"
                                                                    onClick={(e) => { e.stopPropagation(); adjustShotAmount(ing.id, -stepSize, shotConfig.amount_g); }}
                                                                >
                                                                    <Minus className="h-3 w-3" />
                                                                </button>
                                                                <div className="flex-1"></div>
                                                                <button 
                                                                    className="h-6 w-6 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors"
                                                                    onClick={(e) => { e.stopPropagation(); adjustShotAmount(ing.id, stepSize, shotConfig.amount_g); }}
                                                                >
                                                                    <Plus className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="p-6 border-t border-zinc-800 bg-zinc-900/50 backdrop-blur">
                                <Button 
                                    className="w-full h-14 text-lg font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl shadow-xl shadow-indigo-900/20"
                                    onClick={handleFullDispense}
                                    disabled={!selectedVariantId}
                                >
                                    Pour Drink
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}

// -----------------------------
// ADMIN COMPONENT
// -----------------------------

function SodaMachineAdmin({
    ingredients, setIngredients,
    hoses, setHoses,
    cupSizes, setCupSizes,
    recipes, setRecipes,
    onSwitchToKiosk,
    onFactoryReset
}: any) {
  const [tab, setTab] = useState<"settings" | "recipes">("settings");
  
  // UI state
  const [query, setQuery] = useState("");
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [activeVariantTab, setActiveVariantTab] = useState<string>("");

  // Dialogs
  const [ingredientDialogOpen, setIngredientDialogOpen] = useState(false);
  const [ingredientDraft, setIngredientDraft] = useState<Ingredient | null>(null);
  const [ingredientEditMode, setIngredientEditMode] = useState<"create" | "edit">("create");

  const [recipeDialogOpen, setRecipeDialogOpen] = useState(false);
  const [recipeDraft, setRecipeDraft] = useState<Recipe | null>(null);
  const [recipeEditMode, setRecipeEditMode] = useState<"create" | "edit">("create");

  // Add Variant Dialog State
  const [addVariantDialogOpen, setAddVariantDialogOpen] = useState(false);
  const [newVariantCupId, setNewVariantCupId] = useState<string>("");
  const [baseVariantId, setBaseVariantId] = useState<string>("none"); 

  // --- Derived State ---
  const ingredientById = useMemo(() => {
    const m = new Map<string, Ingredient>();
    for (const ing of ingredients) m.set(ing.id, ing);
    return m;
  }, [ingredients]);

  const cupSizeById = useMemo(() => {
    const m = new Map<string, CupSize>();
    for (const cs of cupSizes) m.set(cs.id, cs);
    return m;
  }, [cupSizes]);

  const activeRecipe = useMemo(
    () => recipes.find((r: Recipe) => r.id === activeRecipeId) ?? null,
    [recipes, activeRecipeId]
  );

  const syrupIngredients = useMemo(
    () => ingredients.filter((i: Ingredient) => i.type === "Syrup" && i.enabled),
    [ingredients]
  );

  const recipesFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((r: Recipe) => {
        const nameMatch = r.name.toLowerCase().includes(q);
        const ingredientMatch = r.variants.some(v => 
            v.lines.some(l => {
                const ing = ingredientById.get(l.ingredientId);
                return ing?.name.toLowerCase().includes(q);
            })
        );
        return nameMatch || ingredientMatch;
    });
  }, [recipes, query, ingredientById]);

  // --- ACTIONS ---

  function openCreateIngredient() {
    setIngredientEditMode("create");
    setIngredientDraft({ id: uid(), name: "", type: "Syrup", notes: "", capacity_g: 0, low_warning_g: 0, expiry_minutes: 0, grace_minutes: 0, enabled: true });
    setIngredientDialogOpen(true);
  }
  function openEditIngredient(id: string) {
    const ing = ingredientById.get(id);
    if (!ing) return;
    setIngredientEditMode("edit");
    setIngredientDraft({ ...ing });
    setIngredientDialogOpen(true);
  }
  function saveIngredient() {
    if (!ingredientDraft) return;
    const cleaned: Ingredient = {
      ...ingredientDraft,
      name: ingredientDraft.name.trim(),
      capacity_g: clampInt(Number(ingredientDraft.capacity_g || 0), 0, 1_000_000),
      low_warning_g: clampInt(Number(ingredientDraft.low_warning_g || 0), 0, 1_000_000),
      expiry_minutes: clampInt(Number(ingredientDraft.expiry_minutes || 0), 0, 1_000_000),
      grace_minutes: clampInt(Number(ingredientDraft.grace_minutes || 0), 0, 1_000_000),
    };
    if (cleaned.type === "Water") { cleaned.id = SODA_WATER_ID; cleaned.name = cleaned.name.trim() || "Soda Water (Shared)"; }
    setIngredients((prev: Ingredient[]) => {
      const exists = prev.some((p) => p.id === cleaned.id);
      if (!exists) return [cleaned, ...prev];
      return prev.map((p) => (p.id === cleaned.id ? cleaned : p));
    });
    setIngredientDialogOpen(false);
    setIngredientDraft(null);
  }
  function deleteIngredient(id: string) {
    if (id === SODA_WATER_ID) return;
    setIngredients((prev: Ingredient[]) => prev.filter((i) => i.id !== id));
    setHoses((prev: HoseMap[]) => prev.map((h) => h.ingredientId === id ? { ...h, ingredientId: null, lineType: "Unassigned" } : h));
    setRecipes((prev: Recipe[]) => prev.map(r => ({
      ...r,
      variants: r.variants.map(v => ({
        ...v,
        lines: v.lines.filter(l => l.ingredientId !== id)
      }))
    })));
  }

  // --- LOGO UPLOAD ---
  async function handleIngredientLogoUpload(id: string, file: File) {
      try {
          const url = await fileToDataUrl(file);
          setIngredients((prev: Ingredient[]) => prev.map(i => i.id === id ? { ...i, logoDataUrl: url } : i));
      } catch (e) {
          console.error("Upload failed", e);
      }
  }

  // --- RECIPE LOGO UPLOAD ---
  async function handleRecipeLogoUpload(id: string, file: File) {
      try {
          const url = await fileToDataUrl(file);
          setRecipes((prev: Recipe[]) => prev.map(r => r.id === id ? { ...r, imageDataUrl: url } : r));
      } catch (e) {
          console.error("Upload failed", e);
      }
  }

  function jumpToRecipes(ingredientName: string) {
      setQuery(ingredientName);
      setTab("recipes");
  }

  function assignIngredientToHose(ingredientId: string, hoseNumber: number) {
    setHoses((prev: HoseMap[]) => prev.map(h => {
        if (h.hose === hoseNumber) return { ...h, lineType: "Syrup", ingredientId: ingredientId };
        if (h.ingredientId === ingredientId) return { ...h, lineType: "Unassigned", ingredientId: null };
        return h;
    }));
  }

  function unassignIngredientFromHose(ingredientId: string) {
      setHoses((prev: HoseMap[]) => prev.map(h => {
          if (h.ingredientId === ingredientId) return { ...h, lineType: "Unassigned", ingredientId: null };
          return h;
      }));
  }

  function addCupSize() { setCupSizes((prev: CupSize[]) => [{ id: uid(), label: "New size", volume_ml: 0 }, ...prev]); }
  function updateCupSize(id: string, patch: Partial<CupSize>) { setCupSizes((prev: CupSize[]) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c))); }
  function deleteCupSize(id: string) {
    setCupSizes((prev: CupSize[]) => prev.filter((c) => c.id !== id));
    setRecipes((prev: Recipe[]) => prev.map(r => ({
      ...r,
      variants: r.variants.filter(v => v.cupSizeId !== id)
    })));
  }

  function openCreateRecipe() {
    setRecipeEditMode("create");
    setRecipeDraft({ id: uid(), name: "", description: "", variants: [], isEnabled: true });
    setRecipeDialogOpen(true);
  }

  function openEditRecipe(id: string) {
    const r = recipes.find((x: Recipe) => x.id === id);
    if (!r) return;
    setRecipeEditMode("edit");
    setRecipeDraft(JSON.parse(JSON.stringify(r)) as Recipe);
    setRecipeDialogOpen(true);
  }

  function saveRecipe() {
    if (!recipeDraft) return;
    const cleaned: Recipe = { ...recipeDraft, name: recipeDraft.name.trim() };
    if (!cleaned.name) return;
    setRecipes((prev: Recipe[]) => {
      const exists = prev.some((p) => p.id === cleaned.id);
      if (!exists) return [cleaned, ...prev];
      return prev.map((p) => (p.id === cleaned.id ? cleaned : p));
    });
    setActiveRecipeId(cleaned.id);
    setRecipeDialogOpen(false);
    setRecipeDraft(null);
  }

  function deleteRecipe(id: string) {
    setRecipes((prev: Recipe[]) => prev.filter((r) => r.id !== id));
    if (activeRecipeId === id) setActiveRecipeId(null);
  }

  function openAddVariantDialog() {
    if (!activeRecipe) return;
    setNewVariantCupId("");
    
    // SMART DEFAULT: Copy from the last created variant (if exists)
    const existingVariants = activeRecipe.variants;
    const defaultCopyId = existingVariants.length > 0 ? existingVariants[existingVariants.length - 1].id : "none";
    setBaseVariantId(defaultCopyId);
    
    setAddVariantDialogOpen(true);
  }

  function addRecipeVariant() {
    if (!activeRecipe || !newVariantCupId) return;
    const newVariantId = uid();
    let newLines: RecipeLine[] = [];
    let newShots: ShotConfig[] = []; // New shots array

    if (baseVariantId !== "none") {
      const baseVariant = activeRecipe.variants.find((v: RecipeVariant) => v.id === baseVariantId);
      const baseCup = cupSizeById.get(baseVariant?.cupSizeId || "");
      const targetCup = cupSizeById.get(newVariantCupId);
      if (baseVariant && baseCup && targetCup && baseCup.volume_ml > 0) {
        const ratio = targetCup.volume_ml / baseCup.volume_ml;
        // Scale Lines
        newLines = baseVariant.lines.map((line: RecipeLine) => ({ ...line, id: uid(), amount_g: Math.round(line.amount_g * ratio) }));
        // Scale Shots
        newShots = (baseVariant.allowedShots || []).map((shot: ShotConfig) => ({ ...shot, id: uid(), amount_g: Math.round(shot.amount_g * ratio) }));
      }
    }
    const newVariant: RecipeVariant = { id: newVariantId, cupSizeId: newVariantCupId, lines: newLines, allowedShots: newShots, enabled: true };
    setRecipes((prev: Recipe[]) => prev.map(r => {
      if (r.id !== activeRecipe.id) return r;
      return { ...r, variants: [...r.variants, newVariant] };
    }));
    setAddVariantDialogOpen(false);
    setActiveVariantTab(newVariantId);
  }

  function deleteVariant(recipeId: string, variantId: string) {
    setRecipes((prev: Recipe[]) => prev.map(r => {
      if (r.id !== recipeId) return r;
      return { ...r, variants: r.variants.filter(v => v.id !== variantId) };
    }));
  }

  function addRecipeLine(recipeId: string, variantId: string, ingredientId: string) {
    setRecipes((prev: Recipe[]) => prev.map((r) => {
      if (r.id !== recipeId) return r;
      return {
        ...r,
        variants: r.variants.map(v => {
          if (v.id !== variantId) return v;
          return {
            ...v,
            lines: [...v.lines, { id: uid(), ingredientId, amount_g: 0, waterMode: ingredientById.get(ingredientId)?.type === "Water" ? "Still" : undefined }]
          };
        })
      };
    }));
  }

  function updateRecipeLine(recipeId: string, variantId: string, lineId: string, patch: Partial<RecipeLine>) {
    setRecipes((prev: Recipe[]) => prev.map((r) => {
      if (r.id !== recipeId) return r;
      return {
        ...r,
        variants: r.variants.map(v => {
          if (v.id !== variantId) return v;
          return {
            ...v,
            lines: v.lines.map(l => l.id === lineId ? { ...l, ...patch } : l)
          };
        })
      };
    }));
  }

  function deleteRecipeLine(recipeId: string, variantId: string, lineId: string) {
    setRecipes((prev: Recipe[]) => prev.map((r) => {
      if (r.id !== recipeId) return r;
      return {
        ...r,
        variants: r.variants.map(v => {
          if (v.id !== variantId) return v;
          return { ...v, lines: v.lines.filter(l => l.id !== lineId) };
        })
      };
    }));
  }

  // --- NEW: Add/Update/Delete Allowed Shots ---
  function addAllowedShot(recipeId: string, variantId: string, ingredientId: string) {
      setRecipes((prev: Recipe[]) => prev.map(r => {
          if (r.id !== recipeId) return r;
          return {
              ...r,
              variants: r.variants.map(v => {
                  if (v.id !== variantId) return v;
                  return { ...v, allowedShots: [...(v.allowedShots || []), { id: uid(), ingredientId, amount_g: 15 }] }; // Default 15g
              })
          };
      }));
  }

  function updateAllowedShot(recipeId: string, variantId: string, shotId: string, amount: number) {
      setRecipes((prev: Recipe[]) => prev.map(r => {
          if (r.id !== recipeId) return r;
          return {
              ...r,
              variants: r.variants.map(v => {
                  if (v.id !== variantId) return v;
                  return {
                      ...v,
                      allowedShots: v.allowedShots.map(s => s.id === shotId ? { ...s, amount_g: amount } : s)
                  };
              })
          };
      }));
  }

  function deleteAllowedShot(recipeId: string, variantId: string, shotId: string) {
      setRecipes((prev: Recipe[]) => prev.map(r => {
          if (r.id !== recipeId) return r;
          return {
              ...r,
              variants: r.variants.map(v => {
                  if (v.id !== variantId) return v;
                  return { ...v, allowedShots: v.allowedShots.filter(s => s.id !== shotId) };
              })
          };
      }));
  }

  // Helper for Display Image in Recipe List
  const getListDisplayImage = (r: Recipe) => getRecipeDisplayImage(r, ingredients);

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-white text-zinc-900">
      <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="w-full">
        {/* Page Header */}
        <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border bg-white px-3 py-1 text-xs text-zinc-600 shadow-sm">
                <CupSoda className="h-3.5 w-3.5" />
                Soda Machine Console
                <span className="text-zinc-400">•</span>
                <span className="text-zinc-500">Program & monitor recipes</span>
              </div>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">Console</h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600 md:text-base">
                Manage machine configuration and recipes.
              </p>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" className="gap-2" onClick={onSwitchToKiosk}>
                    <MonitorPlay className="h-4 w-4" /> Open Kiosk Mode
                </Button>
                <Button variant="ghost" size="icon" onClick={onFactoryReset} title="Reset All Data">
                    <RefreshCcw className="h-4 w-4 text-zinc-400" />
                </Button>
                <div className="h-6 w-px bg-zinc-200 mx-2"></div>
                <TabsList>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                    <TabsTrigger value="recipes">Recipes</TabsTrigger>
                </TabsList>
            </div>
          </div>

          <div className="mt-6">
            <TabsContent value="settings" className="mt-0">
               <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  {/* Ingredients Card */}
                  <Card className="overflow-hidden">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <SlidersHorizontal className="h-5 w-5" /> Ingredients
                      </CardTitle>
                      <CardDescription>
                        Configure your ingredients and assign them to physical hoses here.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="text-sm text-zinc-600">
                          Ensuring each enabled ingredient has a unique hose assignment.
                        </div>
                        <Button onClick={openCreateIngredient} className="gap-2">
                          <Plus className="h-4 w-4" /> Add ingredient
                        </Button>
                      </div>
                      <Separator className="my-4" />
                      <div className="grid gap-3">
                        {ingredients.map((ing: Ingredient) => {
                            const assignedHose = hoses.find((h: HoseMap) => h.ingredientId === ing.id);
                            return (
                                <motion.div
                                    key={ing.id}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="rounded-2xl border bg-white p-4 shadow-sm"
                                >
                                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {/* LOGO UPLOAD / ICON AREA */}
                                            <div className="inline-flex items-center gap-2">
                                                <label className="group relative cursor-pointer">
                                                    <input 
                                                        type="file" 
                                                        accept="image/*" 
                                                        className="hidden" 
                                                        onChange={(e) => {
                                                            if (e.target.files && e.target.files[0]) {
                                                                handleIngredientLogoUpload(ing.id, e.target.files[0]);
                                                            }
                                                        }}
                                                    />
                                                    <div className="grid h-16 w-16 place-items-center rounded-xl border bg-zinc-50 overflow-hidden transition-colors group-hover:bg-zinc-100 relative">
                                                        {ing.logoDataUrl ? (
                                                            <img src={ing.logoDataUrl} alt={ing.name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            prettyTypeIcon(ing.type)
                                                        )}
                                                        {/* Hover Hint */}
                                                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <Upload className="h-4 w-4 text-white" />
                                                        </div>
                                                    </div>
                                                </label>

                                                <div className="min-w-0">
                                                    <div className="truncate text-lg font-semibold">{ing.name}</div>
                                                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                                                        {typeBadge(ing.type)}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-4 flex flex-wrap items-center gap-4">
                                            {/* HOSE SELECTION */}
                                            <div className="flex items-center gap-2 rounded-lg border bg-zinc-50 p-2 pr-4">
                                                <div className="grid h-8 w-8 place-items-center rounded bg-white shadow-sm">
                                                    <Cable className="h-4 w-4 text-zinc-500" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <Label className="text-[10px] uppercase text-zinc-500">Physical Connection</Label>
                                                    {ing.type === "Water" ? (
                                                        <div className="text-sm font-semibold">Hose 1 (Fixed)</div>
                                                    ) : (
                                                        <Select 
                                                            value={assignedHose ? String(assignedHose.hose) : "unassigned"}
                                                            onValueChange={(v) => {
                                                                if (v === "unassigned") unassignIngredientFromHose(ing.id);
                                                                else assignIngredientToHose(ing.id, Number(v));
                                                            }}
                                                        >
                                                            <SelectTrigger className="h-7 w-[180px] border-0 bg-transparent p-0 text-sm font-semibold focus:ring-0">
                                                                <SelectValue placeholder="Unassigned" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="unassigned">Unassigned</SelectItem>
                                                                {[2, 3, 4, 5, 6, 7].map(num => {
                                                                    const occupiedBy = hoses.find((h: HoseMap) => h.hose === num)?.ingredientId;
                                                                    const occupierName = occupiedBy ? ingredientById.get(occupiedBy)?.name : null;
                                                                    return (
                                                                        <SelectItem key={num} value={String(num)}>
                                                                            Hose {num} {occupiedBy && occupiedBy !== ing.id ? `(Steal from ${occupierName})` : ""}
                                                                        </SelectItem>
                                                                    );
                                                                })}
                                                            </SelectContent>
                                                        </Select>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Enable Toggle */}
                                            <div className="flex items-center gap-2 rounded-lg border bg-zinc-50 p-2 pr-3">
                                                <div className="flex flex-col">
                                                    <Label className="text-[10px] uppercase text-zinc-500">Status</Label>
                                                    <div className="flex items-center gap-2">
                                                        <div className={`h-2 w-2 rounded-full ${ing.enabled ? "bg-emerald-500" : "bg-zinc-300"}`} />
                                                        <span className="text-sm font-medium">{ing.enabled ? "Active" : "Disabled"}</span>
                                                    </div>
                                                </div>
                                                <Switch
                                                    checked={ing.enabled}
                                                    onCheckedChange={(v) => setIngredients((prev: Ingredient[]) => prev.map(p => p.id === ing.id ? { ...p, enabled: v } : p))}
                                                />
                                            </div>
                                        </div>
                                        
                                        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                            <MiniKV icon={<Package className="h-3 w-3" />} k="Capacity" v={`${ing.capacity_g.toLocaleString()} g`} />
                                            <MiniKV icon={<AlertTriangle className="h-3 w-3" />} k="Low Warn" v={`${ing.low_warning_g.toLocaleString()} g`} />
                                        </div>
                                    </div>
                                    
                                    <div className="flex flex-col justify-start gap-2 pt-1 md:items-end">
                                        <div className="flex items-center gap-2">
                                            <Button variant="ghost" size="sm" onClick={() => openEditIngredient(ing.id)}>Edit</Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="text-red-500 hover:text-red-600 hover:bg-red-50"
                                                onClick={() => deleteIngredient(ing.id)}
                                                disabled={ing.type === "Water"}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <div className="lg:col-span-4">
                  <div className="grid gap-4">
                    <Card>
                      <CardHeader>
                         <CardTitle className="flex items-center gap-2"><CupSoda className="h-5 w-5" /> Cup sizes</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex justify-end">
                          <Button variant="secondary" onClick={addCupSize} className="gap-2"><Plus className="h-4 w-4" /> Add cup size</Button>
                        </div>
                        <div className="mt-4 grid gap-3">
                          {cupSizes.map((cs) => (
                            <CupSizeRow
                              key={cs.id}
                              cupSize={cs}
                              onUpdate={updateCupSize}
                              onDelete={deleteCupSize}
                            />
                          ))}
                          {cupSizes.length === 0 && <div className="p-4 text-center text-sm text-zinc-500">No cup sizes.</div>}
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Plug className="h-5 w-5" /> Active Hoses</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-2">
                                {hoses.filter((h: HoseMap) => h.ingredientId).map((h: HoseMap) => {
                                    const ing = ingredientById.get(h.ingredientId!);
                                    return (
                                        <div key={h.hose} className="flex items-center justify-between text-sm rounded border p-2 bg-white">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold bg-zinc-100 px-2 py-0.5 rounded text-xs">#{h.hose}</span>
                                                {ing?.logoDataUrl ? (
                                                    <img src={ing.logoDataUrl} alt="" className="h-5 w-5 rounded object-cover" />
                                                ) : (
                                                    <span className="grid h-5 w-5 place-items-center rounded bg-zinc-100 text-[10px] text-zinc-500">
                                                        {h.lineType === 'Water' ? 'W' : 'S'}
                                                    </span>
                                                )}
                                                <span>{ing?.name}</span>
                                            </div>
                                            {h.lineType === "Water" && <Badge variant="outline" className="text-[10px]">Water</Badge>}
                                        </div>
                                    );
                                })}
                                {hoses.filter((h: HoseMap) => h.ingredientId).length === 0 && (
                                    <div className="text-zinc-500 text-sm">No hoses assigned.</div>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                  </div>
                </div>
               </div>
            </TabsContent>

            <TabsContent value="recipes" className="mt-0">
              <div className="grid h-[calc(100vh-200px)] gap-6 lg:grid-cols-12">
                {/* Recipe List */}
                <div className="flex flex-col gap-4 lg:col-span-4">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-500" />
                      <Input placeholder="Search recipes or ingredients..." className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
                    </div>
                    <Button onClick={openCreateRecipe} size="icon"><Plus className="h-4 w-4" /></Button>
                  </div>
                  <div className="flex-1 overflow-y-auto rounded-xl border bg-white p-2 shadow-sm">
                    {recipesFiltered.map((r: Recipe) => {
                      const displayImg = getListDisplayImage(r);
                      return (
                      <button
                        key={r.id}
                        onClick={() => { setActiveRecipeId(r.id); setActiveVariantTab(r.variants[0]?.id || ""); }}
                        className={`flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors ${activeRecipeId === r.id ? "bg-zinc-100 ring-1 ring-zinc-200" : "hover:bg-zinc-50"}`}
                      >
                         <div className="h-10 w-10 shrink-0 rounded-lg overflow-hidden bg-zinc-200 grid place-items-center relative">
                            {displayImg ? (
                                <img src={displayImg} className="h-full w-full object-cover" />
                            ) : (
                                <CupSoda className="h-5 w-5 text-zinc-500" />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-zinc-900">{r.name}</div>
                          <div className="truncate text-xs text-zinc-500">
                             {r.variants.length} sizes configured
                          </div>
                        </div>
                      </button>
                    )})}
                    {recipesFiltered.length === 0 && (
                        <div className="p-8 text-center text-sm text-zinc-500">
                            No matching recipes found.
                        </div>
                    )}
                  </div>
                </div>

                {/* Recipe Detail Area */}
                <div className="flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm lg:col-span-8">
                  {activeRecipe ? (
                    <>
                      <div className="flex items-center justify-between border-b px-6 py-4">
                        <div className="flex items-center gap-4">
                            {/* RECIPE IMAGE UPLOAD */}
                            <label className="group relative cursor-pointer h-16 w-16 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 grid place-items-center">
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="hidden" 
                                    onChange={(e) => {
                                        if (e.target.files && e.target.files[0]) {
                                            handleRecipeLogoUpload(activeRecipe.id, e.target.files[0]);
                                        }
                                    }}
                                />
                                {getRecipeDisplayImage(activeRecipe, ingredients) ? (
                                    <img src={getRecipeDisplayImage(activeRecipe, ingredients)!} className="h-full w-full object-cover" />
                                ) : (
                                    <CupSoda className="h-6 w-6 text-zinc-300" />
                                )}
                                <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Upload className="h-4 w-4 text-white" />
                                </div>
                            </label>

                            <div>
                                <h2 className="text-lg font-semibold">{activeRecipe.name}</h2>
                                <p className="text-sm text-zinc-500">{activeRecipe.description || "No description"}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" onClick={() => openEditRecipe(activeRecipe.id)}>Edit Details</Button>
                          <Button variant="destructive" size="icon" onClick={() => deleteRecipe(activeRecipe.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </div>

                      <div className="flex-1 p-6 overflow-y-auto pb-20">
                        {/* Variants Tabs */}
                        <Tabs value={activeVariantTab} onValueChange={setActiveVariantTab} className="h-full flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <TabsList className="bg-zinc-100 p-1">
                                    {activeRecipe.variants.map((v: RecipeVariant) => (
                                        <TabsTrigger key={v.id} value={v.id} className="text-xs px-3 py-1.5">
                                            {cupSizeById.get(v.cupSizeId)?.label || "Unknown Size"}
                                        </TabsTrigger>
                                    ))}
                                    {activeRecipe.variants.length === 0 && <span className="text-xs px-3 text-zinc-400">No sizes yet</span>}
                                </TabsList>
                                <Button size="sm" onClick={openAddVariantDialog} className="gap-2">
                                    <Plus className="h-3.5 w-3.5" /> Add Size
                                </Button>
                            </div>

                            {activeRecipe.variants.map((variant: RecipeVariant) => (
                                <TabsContent key={variant.id} value={variant.id} className="flex-1 mt-0 space-y-6">
                                    
                                    {/* --- SECTION 1: CUP INFO --- */}
                                    <div className="flex items-center justify-between p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                                        <div className="text-sm text-zinc-500">
                                            Cup Volume: <span className="font-bold text-zinc-900">{cupSizeById.get(variant.cupSizeId)?.volume_ml} mL</span>
                                        </div>
                                        <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-red-500" onClick={() => deleteVariant(activeRecipe.id, variant.id)}>
                                            <Trash2 className="h-4 w-4 mr-2" /> Delete Size
                                        </Button>
                                    </div>

                                    {/* --- SECTION 2: BASE INGREDIENTS --- */}
                                    <div>
                                        <div className="mb-3 flex items-center justify-between">
                                            <h3 className="font-semibold text-sm flex items-center gap-2"><FlaskConical className="h-4 w-4 text-zinc-500"/> Base Ingredients</h3>
                                            <Select onValueChange={(v) => addRecipeLine(activeRecipe.id, variant.id, v)}>
                                                <SelectTrigger className="w-[180px] h-8 text-xs"><SelectValue placeholder="Add ingredient..." /></SelectTrigger>
                                                <SelectContent>{ingredients.map(ing => (<SelectItem key={ing.id} value={ing.id}>{ing.name}</SelectItem>))}</SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            {variant.lines.map((line) => {
                                                const ing = ingredientById.get(line.ingredientId);
                                                if (!ing) return null;
                                                return (
                                                    <div key={line.id} className="flex items-center gap-3 rounded-lg border p-3 bg-white shadow-sm">
                                                        {ing.logoDataUrl ? (
                                                            <img src={ing.logoDataUrl} alt="" className="h-8 w-8 rounded object-cover shadow-sm border" />
                                                        ) : (
                                                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-white border shadow-sm">{prettyTypeIcon(ing.type)}</div>
                                                        )}
                                                        
                                                        <div className="min-w-0 flex-1">
                                                            <div className="font-medium text-sm">{ing.name}</div>
                                                        </div>
                                                        
                                                        {ing.type === "Water" && (
                                                            <div className="w-[120px]">
                                                                <Label className="text-[10px] uppercase text-zinc-500">Mode</Label>
                                                                <Select value={line.waterMode || "Still"} onValueChange={(v) => updateRecipeLine(activeRecipe.id, variant.id, line.id, { waterMode: v as WaterMode })}>
                                                                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                                                    <SelectContent><SelectItem value="Still">Still</SelectItem><SelectItem value="Carbonated">Carbonated</SelectItem></SelectContent>
                                                                </Select>
                                                            </div>
                                                        )}

                                                        <div className="w-[100px]">
                                                            <Label className="text-[10px] uppercase text-zinc-500">Amount (g)</Label>
                                                            <Input 
                                                                type="number" 
                                                                className="h-7 text-sm" 
                                                                value={line.amount_g} 
                                                                onChange={(e) => updateRecipeLine(activeRecipe.id, variant.id, line.id, { amount_g: Number(e.target.value) })} 
                                                            />
                                                        </div>

                                                        <Button variant="ghost" size="icon" className="h-7 w-7 text-zinc-400 hover:text-red-500" onClick={() => deleteRecipeLine(activeRecipe.id, variant.id, line.id)}>
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                );
                                            })}
                                            {variant.lines.length === 0 && (
                                                <div className="text-center py-6 border-2 border-dashed rounded-xl text-zinc-400 text-sm">
                                                    No base ingredients. Add one above.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <Separator />

                                    {/* --- SECTION 3: ALLOWED ADD-ONS --- */}
                                    <div>
                                        <div className="mb-3 flex items-center justify-between">
                                            <h3 className="font-semibold text-sm flex items-center gap-2"><Pipette className="h-4 w-4 text-zinc-500"/> Configured Add-ons</h3>
                                            <Select onValueChange={(v) => addAllowedShot(activeRecipe.id, variant.id, v)}>
                                                <SelectTrigger className="w-[180px] h-8 text-xs"><SelectValue placeholder="Allow add-on..." /></SelectTrigger>
                                                <SelectContent>{syrupIngredients.map(ing => (<SelectItem key={ing.id} value={ing.id}>{ing.name}</SelectItem>))}</SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            {(variant.allowedShots || []).map((shot) => {
                                                const ing = ingredientById.get(shot.ingredientId);
                                                if (!ing) return null;
                                                return (
                                                    <div key={shot.id} className="flex items-center gap-3 rounded-lg border border-dashed border-zinc-300 p-3 bg-zinc-50/50">
                                                        {ing.logoDataUrl ? (
                                                            <img src={ing.logoDataUrl} alt="" className="h-8 w-8 rounded object-cover shadow-sm border opacity-70" />
                                                        ) : (
                                                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-white border shadow-sm"><Zap className="h-4 w-4 text-zinc-400"/></div>
                                                        )}
                                                        
                                                        <div className="min-w-0 flex-1">
                                                            <div className="font-medium text-sm text-zinc-700">{ing.name}</div>
                                                            <div className="text-[10px] text-zinc-500">Optional Add-on</div>
                                                        </div>

                                                        <div className="w-[100px]">
                                                            <Label className="text-[10px] uppercase text-zinc-500">Shot Size (g)</Label>
                                                            <Input 
                                                                type="number" 
                                                                className="h-7 text-sm" 
                                                                value={shot.amount_g} 
                                                                onChange={(e) => updateAllowedShot(activeRecipe.id, variant.id, shot.id, Number(e.target.value))} 
                                                            />
                                                        </div>

                                                        <Button variant="ghost" size="icon" className="h-7 w-7 text-zinc-400 hover:text-red-500" onClick={() => deleteAllowedShot(activeRecipe.id, variant.id, shot.id)}>
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                );
                                            })}
                                            {(variant.allowedShots || []).length === 0 && (
                                                <div className="text-center py-6 border-2 border-dashed rounded-xl text-zinc-400 text-sm">
                                                    No add-ons configured for this size.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                </TabsContent>
                            ))}
                            {activeRecipe.variants.length === 0 && (
                                <div className="flex-1 grid place-items-center text-zinc-500">
                                    <div className="text-center">
                                        <Copy className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                        <p>No sizes configured for this recipe.</p>
                                        <Button variant="link" onClick={openAddVariantDialog}>Add a size</Button>
                                    </div>
                                </div>
                            )}
                        </Tabs>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-zinc-500"><CupSoda className="mb-2 h-10 w-10 opacity-20" /><p>Select a recipe to view details</p></div>
                  )}
                </div>
              </div>
            </TabsContent>
          </div>
        </div>

        {/* --- DIALOGS --- */}
        
        <Dialog open={ingredientDialogOpen} onOpenChange={setIngredientDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{ingredientEditMode === "create" ? "Add ingredient" : "Edit ingredient"}</DialogTitle>
              <DialogDescription>Configure ingredient details.</DialogDescription>
            </DialogHeader>
            {ingredientDraft && (
              <div className="grid gap-4 py-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div><Label>Name</Label><Input value={ingredientDraft.name} onChange={(e) => setIngredientDraft({ ...ingredientDraft, name: e.target.value })} /></div>
                  <div>
                    <Label>Type</Label>
                    <Select value={ingredientDraft.type} onValueChange={(v) => setIngredientDraft({ ...ingredientDraft, type: v as IngredientType })} disabled={ingredientEditMode === "edit" || ingredientDraft.type === "Water"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="Syrup">Syrup</SelectItem><SelectItem value="Water">Soda Water</SelectItem></SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>Notes</Label><Textarea value={ingredientDraft.notes} onChange={(e) => setIngredientDraft({ ...ingredientDraft, notes: e.target.value })} /></div>
                
                <div className="grid gap-4 sm:grid-cols-4">
                  <div><Label>Capacity (g)</Label><Input type="number" value={ingredientDraft.capacity_g} onChange={(e) => setIngredientDraft({ ...ingredientDraft, capacity_g: Number(e.target.value) })} /></div>
                  <div><Label>Low Warn</Label><Input type="number" value={ingredientDraft.low_warning_g} onChange={(e) => setIngredientDraft({ ...ingredientDraft, low_warning_g: Number(e.target.value) })} /></div>
                  <div><Label>Expiry (m)</Label><Input type="number" value={ingredientDraft.expiry_minutes} onChange={(e) => setIngredientDraft({ ...ingredientDraft, expiry_minutes: Number(e.target.value) })} /></div>
                  <div><Label>Grace (m)</Label><Input type="number" value={ingredientDraft.grace_minutes} onChange={(e) => setIngredientDraft({ ...ingredientDraft, grace_minutes: Number(e.target.value) })} /></div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setIngredientDialogOpen(false)}>Cancel</Button>
              <Button onClick={saveIngredient}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={recipeDialogOpen} onOpenChange={setRecipeDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{recipeEditMode === "create" ? "New Recipe" : "Edit Recipe"}</DialogTitle></DialogHeader>
            {recipeDraft && (
              <div className="grid gap-4 py-4">
                <div><Label>Name</Label><Input value={recipeDraft.name} onChange={e => setRecipeDraft({ ...recipeDraft, name: e.target.value })} /></div>
                <div><Label>Description</Label><Input value={recipeDraft.description} onChange={e => setRecipeDraft({ ...recipeDraft, description: e.target.value })} /></div>
                <div className="flex items-center gap-2"><Switch checked={recipeDraft.isEnabled} onCheckedChange={c => setRecipeDraft({ ...recipeDraft, isEnabled: c })} /><Label>Enabled</Label></div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setRecipeDialogOpen(false)}>Cancel</Button>
              <Button onClick={saveRecipe}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* NEW: ADD VARIANT DIALOG with AUTO-CALCULATE */}
        <Dialog open={addVariantDialogOpen} onOpenChange={setAddVariantDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Cup Size</DialogTitle>
              <DialogDescription>Add a new size to this recipe.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
               <div className="grid gap-2">
                 <Label>Target Size</Label>
                 <Select value={newVariantCupId} onValueChange={setNewVariantCupId}>
                   <SelectTrigger><SelectValue placeholder="Select cup size" /></SelectTrigger>
                   <SelectContent>
                     {cupSizes.map((cs: CupSize) => (
                       <SelectItem 
                         key={cs.id} 
                         value={cs.id}
                         disabled={activeRecipe?.variants.some(v => v.cupSizeId === cs.id)}
                        >
                         {cs.label} ({cs.volume_ml}mL)
                       </SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
               
               {/* Ratio Calculator */}
               <div className="grid gap-2">
                 <Label>Auto-calculate from...</Label>
                 <Select value={baseVariantId} onValueChange={setBaseVariantId}>
                    <SelectTrigger><SelectValue placeholder="Do not auto-calculate" /></SelectTrigger>
                    <SelectContent>
                       <SelectItem value="none">Empty (Start from scratch)</SelectItem>
                       {activeRecipe?.variants.map((v: RecipeVariant) => (
                          <SelectItem key={v.id} value={v.id}>
                             Clone from {cupSizeById.get(v.cupSizeId)?.label} ({cupSizeById.get(v.cupSizeId)?.volume_ml}mL)
                          </SelectItem>
                       ))}
                    </SelectContent>
                 </Select>
               </div>

               {baseVariantId !== "none" && newVariantCupId && (
                  <div className="rounded-lg bg-zinc-100 p-3 text-sm flex items-center gap-3">
                     <Calculator className="h-5 w-5 text-zinc-500" />
                     <div>
                        <div>Calculated Ratio: 
                            <span className="font-bold ml-1">
                                {((cupSizeById.get(newVariantCupId)?.volume_ml || 1) / (cupSizeById.get(activeRecipe?.variants.find(v => v.id === baseVariantId)?.cupSizeId || "")?.volume_ml || 1)).toFixed(2)}x
                            </span>
                        </div>
                        <div className="text-zinc-500 text-xs mt-1">Ingredients and add-ons will be scaled automatically.</div>
                     </div>
                  </div>
               )}
            </div>
            <DialogFooter>
               <Button variant="outline" onClick={() => setAddVariantDialogOpen(false)}>Cancel</Button>
               <Button onClick={addRecipeVariant} disabled={!newVariantCupId}>Add Size</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </Tabs>
    </div>
  );
} 