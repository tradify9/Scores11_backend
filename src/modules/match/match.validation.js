import Joi from 'joi';

export const createMatchSchema = Joi.object({
  team1: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    'string.pattern.base': 'Team 1 must be valid 24-char ObjectId',
    'string.empty': 'Team 1 is required',
    'any.required': 'Team 1 is required'
  }),
  team2: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    'string.pattern.base': 'Team 2 must be valid 24-char ObjectId',
    'string.empty': 'Team 2 is required',
    'any.required': 'Team 2 is required'
  }),
  tournament: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).optional().allow('', null).messages({
    'string.pattern.base': 'Tournament must be valid ObjectId'
  }),
  venue: Joi.object({
    name: Joi.string().required().trim().min(2).max(100).messages({
      'string.empty': 'Venue name is required',
      'string.min': 'Venue name must be at least 2 characters',
      'string.max': 'Venue name cannot exceed 100 characters'
    }),
    city: Joi.string().optional().allow('').max(50),
    country: Joi.string().optional().allow(''),
    capacity: Joi.number().optional(),
    // Captured from the scorer's phone GPS when creating the match.
    latitude: Joi.number().min(-90).max(90).optional(),
    longitude: Joi.number().min(-180).max(180).optional(),
    address: Joi.string().optional().allow('').max(250)
  }).required().messages({
    'any.required': 'Venue information is required'
  }),
  scheduledDate: Joi.date().iso().optional().allow(null, '').messages({
    'date.format': 'Scheduled date must be valid ISO date'
  }),
  startTime: Joi.string().optional().allow('').pattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/).messages({
    'string.pattern.base': 'Start time must be HH:MM format'
  }),
  format: Joi.string().lowercase().valid('t20', 'odi', 'test', 't10', 'custom').default('t20').messages({
    'any.only': 'Invalid format. Must be one of: t20, odi, test, t10, custom'
  }),
  matchType: Joi.string().valid('league', 'knockout', 'quarter_final', 'semi_final', 'final', 'practice', 'friendly').default('league').messages({
    'any.only': 'Invalid match type'
  }),
  overs: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.min': 'Overs must be at least 1',
    'number.max': 'Overs cannot exceed 100'
  }),
  ballType: Joi.string().valid('leather', 'tennis', 'rubber', 'custom').default('leather'),
  matchCategory: Joi.string().valid('standard', 'professional', 'casual', 'gully', 'child', 'indoor', 'custom').default('standard'),
  penaltyOvers: Joi.number().min(0).default(0),
  // Test matches: scheduled days decide the follow-on lead (ICC Law 14.1)
  testDays: Joi.number().integer().min(1).max(5).optional(),
  followOnRuns: Joi.number().integer().min(1).max(500).optional(),
  scoringRules: Joi.object({
    ballType: Joi.string().valid('leather', 'tennis', 'rubber', 'custom').default('leather'),
    matchCategory: Joi.string().valid('standard', 'professional', 'casual', 'gully', 'child', 'indoor', 'custom').default('standard'),
    penaltyOvers: Joi.number().min(0).default(0),
    testDays: Joi.number().integer().min(1).max(5).optional(),
    followOnRuns: Joi.number().integer().min(1).max(500).optional()
  }).optional()
});

export default {
  createMatchSchema
};
