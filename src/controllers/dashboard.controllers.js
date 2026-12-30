import mongoose from "mongoose"
import {Video} from "../models/video.model.js"
import {Comment} from "../models/comment.model.js"
import {Tweet} from "../models/tweet.model.js"
import {User} from "../models/user.model.js"
import {Subscription} from "../models/subscription.model.js"
import {Like} from "../models/like.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"

const getChannelStats = asyncHandler(async (req, res) => {
    // TODO: Get the channel stats like total video views, total subscribers, total videos, total likes etc.
    const {channelId} = req.params
    if(!mongoose.Types.ObjectId.isValid(channelId)){
        throw new ApiError(400, "Invalid channel ID");
    }
    const channel = await User.findById(channelId);
    if(!channel){
        throw new ApiError(404, "Channel not found");
    }
    const totalVideos = await Video.countDocuments({owner: channelId});
    const totalSubscribers = await Subscription.countDocuments({channel: channelId});

    const totalViews = await Video.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(channelId)
            }
        },
        {
            $group: 
                {_id: null,
            totalViews: { $sum: "$views" },
            videoLikes: { $sum: "$likes" }}
        }
    ])
    const views = totalViews[0]?.totalViews ?? 0;

    const commentLikes = await Comment.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(channelId)
            }
        },
        {
            $group: 
                {_id: null,
            commentLikes: { $sum: "$likes" }}
        }
    ])
    
    const tweetLikes = await Tweet.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(channelId)
            }
        },
        {
            $group: 
                {_id: null,
            tweetLikes: { $sum: "$likes" }}
        }
    ])
    const likes = (totalViews[0]?.videoLikes ?? 0) + (commentLikes[0]?.commentLikes ?? 0) + (tweetLikes[0]?.tweetLikes ?? 0);

    return res.status(200).json(
        new ApiResponse(200, {
            totalVideos,
            totalSubscribers,
            totalViews: views,
            totalLikes: likes
        }, "Channel stats fetched successfully")
    )

})

const getChannelVideos = asyncHandler(async (req, res) => {
    // TODO: Get all the videos uploaded by the channel
    const {channelId} = req.params
    const {page = "1", limit = "10"} = req.query
    if(!mongoose.Types.ObjectId.isValid(channelId)){
        throw new ApiError(400, "Invalid channel ID");
    }
    const channel = await User.findById(channelId);
    if(!channel){
        throw new ApiError(404, "Channel not found");
    }
    const pageNum = Number(page);
    const limitNum = Number(limit);
    if (
        !Number.isSafeInteger(pageNum) ||
        !Number.isSafeInteger(limitNum) ||
        pageNum < 1 ||
        limitNum < 1 ||
        limitNum > 50
    ) {
        throw new ApiError(400, "Invalid page or limit");
    }
    const skip = (pageNum - 1) * limitNum;

    const videos = await Video.find({
        owner: channelId,
        visibility: "public"
    }).skip(skip).limit(limitNum);
    return res.status(200).json(
        new ApiResponse(200, videos, "Channel videos fetched successfully")
    )
})

export {
    getChannelStats, 
    getChannelVideos
    }