import mongoose from 'mongoose';
import Player from './player.model.js';
import User from '../user/user.model.js';

/**
 * Resolve an id that may be a Player _id OR a User _id (the app links to
 * profiles from followers/following lists, which only carry user ids).
 * Returns the Player _id string, or null when no Player exists.
 */
export const resolvePlayerId = async (id) => {
  if (!id || !mongoose.isValidObjectId(id)) return null;
  const direct = await Player.exists({ _id: id });
  if (direct) return id.toString();
  const byUser = await Player.findOne({ user: id }).select('_id').lean();
  if (byUser) return byUser._id.toString();
  const user = await User.findById(id).select('cricketProfile.playerId').lean();
  const linked = user?.cricketProfile?.playerId;
  if (linked && (await Player.exists({ _id: linked }))) return linked.toString();
  return null;
};

export default resolvePlayerId;
