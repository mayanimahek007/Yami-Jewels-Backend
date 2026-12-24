const MetalPricing = require('../models/metalPricingModel');
const Product = require('../models/productModel');
const { calculateProductPrice } = require('../utils/jewelryPricing');

const getSettings = async () => (await MetalPricing.findOneAndUpdate({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true, new: true, setDefaultsOnInsert: true })).toObject();

exports.get = async (req, res, next) => {
  try { res.json({ status: 'success', data: { pricing: await getSettings() } }); }
  catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  try {
    const { metals, goldLabour, platinumLabour } = req.body;
    if (!Array.isArray(metals) || metals.some((item) => !item.name || !Number.isFinite(Number(item.pricePerGram)) || Number(item.pricePerGram) < 0 || (item.netWeightFactorFrom14K !== undefined && (!Number.isFinite(Number(item.netWeightFactorFrom14K)) || Number(item.netWeightFactorFrom14K) < 0)))) {
      return res.status(400).json({ status: 'fail', message: 'Every metal needs a name, a non-negative price per gram, and a valid 14K net weight factor.' });
    }
    const settings = await MetalPricing.findOneAndUpdate({ key: 'default' }, { $set: { metals, goldLabour, platinumLabour } }, { upsert: true, new: true, runValidators: true });
    const products = await Product.find({ pricingEnabled: true });
    for (const product of products) {
      calculateProductPrice(product, settings);
      await product.save();
    }
    res.json({ status: 'success', message: `Rates saved and ${products.length} product prices recalculated.`, data: { pricing: settings, updatedProducts: products.length } });
  } catch (error) { next(error); }
};
