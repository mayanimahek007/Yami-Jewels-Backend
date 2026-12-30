const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide product name'],
    trim: true
  },
  sku: {
    type: String,
    required: [true, 'Please provide product SKU'],
    trim: true,
    unique: true
  },
  categoryName: {
    type: String,
    required: [true, 'Please provide category name'],
    trim: true
  },
  size: {
    type: String,
    trim: true
  },
  discount: {
    type: Number,
    default: 0
  },
  bestSeller: {
    type: Boolean,
    default: false
  },
  topProduct: {
    type: Boolean,
    default: false
  },
  stock: {
    type: Number,
    required: [true, 'Please provide stock quantity'],
    default: 0
  },
  regularPrice: {
    type: Number
  },
  salePrice: {
    type: Number
  },
  manualSalePrice: { type: Number, default: 0 },
  pricingEnabled: { type: Boolean, default: false },
  metalName: { type: String, default: 'Gold' },
  karat: { type: String, default: '18K' },
  jewelleryType: { type: String, default: 'ring' },
  grossWeight: { type: Number, default: 0 },
  netWeight: { type: Number, default: 0 },
  referenceNetWeight14K: { type: Number, default: 0 },
  metalPercentage: { type: Number, default: 100 },
  fineWeight: { type: Number, default: 0 },
  centerDiamondWeight: { type: Number, default: 0 },
  sideDiamondWeight: { type: Number, default: 0 },
  totalDiamondWeight: { type: Number, default: 0 },
  centerDiamondPrice: { type: Number, default: 0 },
  sideDiamondPrice: { type: Number, default: 0 },
  totalDiamondPrice: { type: Number, default: 0 },
  otherCharges: { type: Number, default: 0 },
  metalVariations: [{
    type: {
      type: String,
      required: [true, 'Please provide metal type']
    },
    color: String,
    karat: String,
    regularPrice: {
      type: Number
    },
    salePrice: {
      type: Number
    },
    fineWeight: { type: Number, default: 0 },
    netWeight: { type: Number, default: 0 },
    grossWeight: { type: Number, default: 0 },
    additionalInfo: String,
    images: [{
      url: {
        type: String,
        required: false
      },
      alt: String
    }],
    videoUrl: String
  }],
  images: [{
    url: {
      type: String,
      required: [true, 'Please provide image URL']
    },
    alt: String
  }],
  videoUrl: String,
  description: {
    type: String,
    trim: true
  },
  isWishlisted: {
    type: Boolean,
    default: false
  },
  ratingsAverage: {
    type: Number,
    default: 4.5,
    min: [1, 'Rating must be above 1.0'],
    max: [5, 'Rating must be below 5.0'],
    set: val => Math.round(val * 10) / 10
  },
  ratingsQuantity: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
productSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
