const mongoose = require('mongoose');

const metalRateSchema = new mongoose.Schema({
  name: { type: String, required: true },
  pricePerGram: { type: Number, default: 0, min: 0 },
  netWeightFactorFrom14K: { type: Number, default: 1, min: 0 }
}, { _id: false });

const pricingSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  metals: { type: [metalRateSchema], default: () => [
    { name: 'Gold 24K', pricePerGram: 0, netWeightFactorFrom14K: 1 }, { name: 'Gold 22K', pricePerGram: 0, netWeightFactorFrom14K: 1 },
    { name: 'Gold 18K', pricePerGram: 0, netWeightFactorFrom14K: 15.8 / 13.4 }, { name: 'Gold 14K', pricePerGram: 0, netWeightFactorFrom14K: 1 },
    { name: 'Gold 10K', pricePerGram: 0, netWeightFactorFrom14K: 11.8 / 13.4 },
    { name: 'Gold 9K', pricePerGram: 0, netWeightFactorFrom14K: 11.6 / 13.4 }, { name: 'Platinum PT950', pricePerGram: 0, netWeightFactorFrom14K: 22 / 13.4 },
    { name: 'Silver 925', pricePerGram: 0, netWeightFactorFrom14K: 10.6 / 13.4 }
  ] },
  goldLabour: { type: mongoose.Schema.Types.Mixed, default: { braceletNecklace: 0, ringPendantEarring: 0, minimum: 0 } },
  platinumLabour: { type: mongoose.Schema.Types.Mixed, default: { braceletNecklace: 0, ringPendantEarring: 0, minimum: 0 } }
});

module.exports = mongoose.model('MetalPricing', pricingSchema);
