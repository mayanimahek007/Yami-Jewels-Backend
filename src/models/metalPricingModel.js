const mongoose = require('mongoose');

const metalRateSchema = new mongoose.Schema({
  name: { type: String, required: true },
  pricePerGram: { type: Number, default: 0, min: 0 },
  metalPercentage: { type: Number, min: 0, max: 100 },
  netWeightFactorFrom14K: { type: Number, default: 1, min: 0 }
}, { _id: false });

const pricingSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  metals: { type: [metalRateSchema], default: () => [
    { name: 'Gold 24K', pricePerGram: 0, metalPercentage: 100, netWeightFactorFrom14K: 1 },
    { name: 'Gold 18K', pricePerGram: 0, metalPercentage: 75, netWeightFactorFrom14K: 0.798 }, { name: 'Gold 14K', pricePerGram: 0, metalPercentage: 58.5, netWeightFactorFrom14K: 0.673 },
    { name: 'Gold 10K', pricePerGram: 0, metalPercentage: 41.67, netWeightFactorFrom14K: 0.596 },
    { name: 'Gold 9K', pricePerGram: 0, metalPercentage: 37.5, netWeightFactorFrom14K: 0.586 }, { name: 'Platinum PT950', pricePerGram: 0, metalPercentage: 95, netWeightFactorFrom14K: 1.111 },
    { name: 'Silver 925', pricePerGram: 0, metalPercentage: 100, netWeightFactorFrom14K: 0.536 }
  ] },
  goldLabour: { type: mongoose.Schema.Types.Mixed, default: { braceletNecklace: 40, ringPendantEarring: 35, minimum: 55 } },
  platinumLabour: { type: mongoose.Schema.Types.Mixed, default: { braceletNecklace: 45, ringPendantEarring: 40, minimum: 65 } },
  labourDefaultsApplied: { type: Boolean }
});

module.exports = mongoose.model('MetalPricing', pricingSchema);
