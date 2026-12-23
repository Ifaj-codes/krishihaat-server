import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/apiError.js';
import { BatchModel } from '../batch/batch.model.js';
import { CropModel } from '../crop/crop.model.js';

function getGenAIClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new AppError(
      503,
      'Gemini AI is not configured yet. Please set GEMINI_API_KEY on the server.'
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

function handleGeminiError(err: unknown): never {
  console.error('Gemini API error:', err);
  const msg = err instanceof Error ? err.message : '';
  if (msg.includes('429') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('rate')) {
    throw new AppError(
      429,
      'KrishiHaat AI is currently busy due to free-tier rate limits. Please try again in a few seconds.'
    );
  }
  throw new AppError(502, 'KrishiHaat AI could not generate a response right now. Please try again.');
}

export async function askHarvestAssistant(question: string) {
  if (!question?.trim()) {
    throw new AppError(400, 'Please enter a question for KrishiHaat AI.');
  }

  const [openBatches, activeCrops] = await Promise.all([
    BatchModel.find({ status: 'open', availableKg: { $gt: 0 } })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean(),
    CropModel.find({ isActive: true }).select('name category season').lean(),
  ]);

  const batchContext = openBatches.map((b) => ({
    id: String(b._id),
    title: b.title,
    cropName: b.cropName,
    category: b.category,
    district: b.district,
    harvestDate: new Date(b.harvestDate).toISOString().slice(0, 10),
    pricePerKg: b.pricePerKg,
    availableKg: b.availableKg,
    minOrderKg: b.minOrderKg,
    deliveryCharge: b.deliveryCharge,
    farmName: b.farmName,
  }));

  const ai = getGenAIClient();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Buyer question: "${question.trim()}"

Live Open Harvest Batches on KrishiHaat (JSON):
${JSON.stringify(batchContext)}

Active Crops on KrishiHaat:
${JSON.stringify(activeCrops)}

Respond strictly as JSON with shape:
{
  "answer": "Helpful, concise response grounded ONLY in the live batches above. Mention exact prices in BDT/kg, minimum order kg, available kg, district, and harvest date. If nothing matches well, politely say so and suggest the closest available batches.",
  "recommendedBatchIds": ["array of up to 3 matching batch id strings from the live batches list"]
}`,
      config: {
        systemInstruction:
          'You are KrishiHaat AI, a friendly farm-to-home harvest pre-order assistant for Bangladesh. Stay strictly on topic about KrishiHaat harvests, produce freshness, pre-ordering, districts, and pricing. Never invent batches or prices not present in the provided JSON context.',
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    let parsed: { answer?: string; recommendedBatchIds?: string[] } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { answer: text, recommendedBatchIds: [] };
    }

    const validIds = new Set(batchContext.map((b) => b.id));
    const matchedIds = (parsed.recommendedBatchIds || []).filter((id) => validIds.has(id)).slice(0, 3);
    const recommendedBatches = openBatches.filter((b) => matchedIds.includes(String(b._id)));

    return {
      answer: parsed.answer || 'Here is what I found for your harvest request.',
      recommendedBatches,
    };
  } catch (err) {
    handleGeminiError(err);
  }
}

export async function generateBatchCopyAndPrice(input: {
  cropId: string;
  district: string;
  keywords?: string;
}) {
  if (!input.cropId || !input.district?.trim()) {
    throw new AppError(400, 'Please select a crop and district first.');
  }

  const [crop, comparableBatches] = await Promise.all([
    CropModel.findById(input.cropId).lean(),
    BatchModel.find({ cropId: input.cropId, status: { $in: ['open', 'dispatched', 'delivered'] } })
      .select('title district pricePerKg totalKg minOrderKg')
      .limit(10)
      .lean(),
  ]);

  if (!crop) {
    throw new AppError(404, 'Crop not found.');
  }

  const ai = getGenAIClient();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Crop: ${crop.name} (${crop.category}, season: ${crop.season})
Origin District: ${input.district.trim()}
Farmer Keywords/Notes: ${input.keywords?.trim() || 'Fresh direct farm harvest, chemical-free, careful crate packing'}
Existing KrishiHaat batches for this crop: ${JSON.stringify(comparableBatches)}

Return strictly JSON with:
{
  "suggestedTitle": "Short compelling batch title including district and crop (max 70 chars)",
  "suggestedDescription": "2-3 warm, trustworthy sentences describing harvest quality, natural ripening/farming, and crate packing (max 380 chars)",
  "suggestedPricePerKg": 120,
  "priceReasoning": "1 concise sentence explaining the fair BDT/kg farm-direct price suggestion"
}`,
      config: {
        systemInstruction:
          'You are KrishiHaat Co-op Advisor helping Bangladeshi farmer cooperatives write honest, appealing harvest batch listings and choose fair direct-to-consumer BDT/kg prices.',
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      suggestedTitle?: string;
      suggestedDescription?: string;
      suggestedPricePerKg?: number;
      priceReasoning?: string;
    };

    return {
      suggestedTitle: parsed.suggestedTitle || `${input.district.trim()} ${crop.name} Fresh Harvest`,
      suggestedDescription:
        parsed.suggestedDescription ||
        `Freshly harvested ${crop.name} direct from verified growers in ${input.district.trim()}, packed cleanly for home delivery.`,
      suggestedPricePerKg: Number(parsed.suggestedPricePerKg) || 120,
      priceReasoning:
        parsed.priceReasoning || 'Balanced farm-direct rate based on seasonal supply in your district.',
    };
  } catch (err) {
    handleGeminiError(err);
  }
}

export async function getCropStorageAndRecipes(batchId: string) {
  const batch = await BatchModel.findById(batchId).lean();
  if (!batch) {
    throw new AppError(404, 'Harvest batch not found.');
  }

  const ai = getGenAIClient();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Produce: ${batch.cropName} (${batch.category}) from ${batch.district}
Batch title: ${batch.title}

Return strictly JSON with:
{
  "storageTips": ["3 short, practical tips to keep this produce fresh at home in Bangladesh's climate"],
  "recipes": [
    { "name": "Recipe Name", "summary": "1-2 sentence Bangladeshi-friendly preparation idea" },
    { "name": "Recipe Name 2", "summary": "1-2 sentence preparation idea" }
  ]
}`,
      config: {
        systemInstruction:
          'You are KrishiHaat Produce Care Guide, helping buyers store fresh Bangladeshi farm produce properly and enjoy simple traditional or modern recipes.',
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      storageTips?: string[];
      recipes?: Array<{ name: string; summary: string }>;
    };

    return {
      storageTips: parsed.storageTips || [],
      recipes: parsed.recipes || [],
    };
  } catch (err) {
    handleGeminiError(err);
  }
}
