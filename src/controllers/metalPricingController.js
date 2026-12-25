const MetalPricing = require('../models/metalPricingModel');
const Product = require('../models/productModel');
const { calculateProductPrice } = require('../utils/jewelryPricing');

const defaultMetalPercentage = (name) => {
  const defaults = [
    [/gold\s*24k|24k\s*gold/i, 100], [/gold\s*22k|22k\s*gold/i, 91.67],
    [/gold\s*18k|18k\s*gold/i, 75], [/gold\s*14k|14k\s*gold/i, 58.5],
    [/gold\s*10k|10k\s*gold/i, 41.67], [/gold\s*9k|9k\s*gold/i, 37.5],
    [/platinum\s*pt?950|pt?950\s*platinum/i, 95], [/silver/i, 100]
  ];
  return defaults.find(([pattern]) => pattern.test(name))?.[1] ?? 100;
};

const getSettings = async () => {
  let settings = await MetalPricing.findOneAndUpdate({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  if (settings.labourDefaultsApplied !== true) {
    const isAllZero = (group) => ['braceletNecklace', 'ringPendantEarring', 'minimum'].every((key) => Number(group?.[key] || 0) === 0);
    const set = { labourDefaultsApplied: true };
    if (isAllZero(settings.goldLabour)) set.goldLabour = { braceletNecklace: 40, ringPendantEarring: 35, minimum: 55 };
    if (isAllZero(settings.platinumLabour)) set.platinumLabour = { braceletNecklace: 45, ringPendantEarring: 40, minimum: 65 };
    settings = await MetalPricing.findOneAndUpdate({ key: 'default' }, { $set: set }, { new: true, runValidators: true });
  }
  return settings.toObject();
};

exports.get = async (req, res, next) => {
  try { res.json({ status: 'success', data: { pricing: await getSettings() } }); }
  catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  try {
    const { metals, goldLabour, platinumLabour } = req.body;
    if (!Array.isArray(metals) || metals.some((item) => !item.name || !Number.isFinite(Number(item.pricePerGram)) || Number(item.pricePerGram) < 0 || !Number.isFinite(Number(item.metalPercentage ?? 100)) || Number(item.metalPercentage ?? 100) < 0 || Number(item.metalPercentage ?? 100) > 100 || (item.netWeightFactorFrom14K !== undefined && (!Number.isFinite(Number(item.netWeightFactorFrom14K)) || Number(item.netWeightFactorFrom14K) < 0)))) {
      return res.status(400).json({ status: 'fail', message: 'Enter a valid name, non-negative rate, metal percentage from 0 to 100, and net weight factor for each metal.' });
    }
    const baseRate = Number(metals.find((item) => /gold\s*24k|24k\s*gold/i.test(item.name))?.pricePerGram || 0);
    const normalizedMetals = metals.map((item) => {
      const metalPercentage = Number(item.metalPercentage ?? defaultMetalPercentage(item.name));
      const isManual = /silver|platinum/i.test(item.name);
      return { ...item, metalPercentage, pricePerGram: isManual ? Number(item.pricePerGram) : Math.round(baseRate * metalPercentage) / 100 };
    });
    const settings = await MetalPricing.findOneAndUpdate({ key: 'default' }, { $set: { metals: normalizedMetals, goldLabour, platinumLabour, labourDefaultsApplied: true } }, { upsert: true, new: true, runValidators: true });
    const products = await Product.find({ pricingEnabled: true });
    for (const product of products) {
      calculateProductPrice(product, settings);
      await product.save();
    }
    res.json({ status: 'success', message: `Rates saved and ${products.length} product prices recalculated.`, data: { pricing: settings, updatedProducts: products.length } });
  } catch (error) { next(error); }
};
