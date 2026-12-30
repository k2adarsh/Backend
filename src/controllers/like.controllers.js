import mongoose, {isValidObjectId} from "mongoose"
import {Like} from "../models/like.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import mongoose from "mongoose"
import { Video } from "../models/video.model.js"
import { Comment } from "../models/comment.model.js"
import { Tweet } from "../models/tweet.model.js"
import { User } from "../models/user.model.js"

const LikeContent = asyncHandler(async (req, res) => {
    const { root_type, root_id, target_type, target_id } = req.body
    const likedBy = req.user;
    if(!["Video","Tweet"].includes(root_type)){
        throw new ApiError(401,"Invalid Root type")
    }
    if(!["Comment","Video", "Tweet"].includes(target_type)){
        throw new ApiError(401,"Invalid target type")
    }
    if(!root_id){
        throw new ApiError(401,"Root id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(root_id)){
        throw new ApiError(401,"Invalid ROOT ID")
    }
    if(!target_id){
        throw new ApiError(401,"Target id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(target_id)){
        throw new ApiError(401,"Invalid TARGET ID")
    }
    const existingLike = await Like.find({
        root_type,
        root_id,
        target_type,
        target_id,
        likedBy
    })
    if(likedBy){
        return res.status(200).json(
            new ApiResponse(200, existingLike, "Already liked")
        )
    }
    const newLike = await Like.create({
        root_type,
        root_id,
        target_type,
        target_id,
        likedBy
    })
    if (target_type == "Video") {
        await Video.findByIdAndUpdate(target_id, {
            $inc: { likes: 1 }
        });
    }
    else if (target_type == "Comment") {
        await Comment.findByIdAndUpdate(target_id, {
            $inc: { likes: 1 }
        });
    }
    else if (target_type == "Tweet") {
        await Tweet.findByIdAndUpdate(target_id, {
            $inc: { likes: 1 }
        });
    }
    return res.status(200).json(
        new ApiResponse(200, newLike, "Liked successfully")
    )
})

const RemoveLike = asyncHandler(async (req, res) => {
    const { root_type, root_id, target_type, target_id } = req.body
    const likedBy = req.user;
    if(!["Video","Tweet"].includes(root_type)){
        throw new ApiError(401,"Invalid Root type")
    }
    if(!["Comment","Video", "Tweet"].includes(target_type)){
        throw new ApiError(401,"Invalid target type")
    }
    if(!root_id){
        throw new ApiError(401,"Root id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(root_id)){
        throw new ApiError(401,"Invalid ROOT ID")
    }
    if(!target_id){
        throw new ApiError(401,"Target id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(target_id)){
        throw new ApiError(401,"Invalid TARGET ID")
    }
    const existingLike = await Like.find({
        root_type,
        root_id,
        target_type,
        target_id,
        likedBy
    })
    if(!existingLike){
        throw new ApiError(404,"Like not found")
    }
    await Like.deleteOne({
        root_type,
        root_id,
        target_type,
        target_id,
        likedBy
    })
    if (target_type == "Video") {
        await Video.findByIdAndUpdate(target_id, {
            $inc: { likes: -1 }
        });
    }
    else if (target_type == "Comment") {
        await Comment.findByIdAndUpdate(target_id, {
            $inc: { likes: -1 }
        });
    }
    else if (target_type == "Tweet") {
        await Tweet.findByIdAndUpdate(target_id, {
            $inc: { likes: -1 }
        });
    }
    return res.status(200).json(
        new ApiResponse(200, {}, "Like removed successfully")
    )
})

const getLikedVideos = asyncHandler(async (req, res) => {
    //TODO: get all liked videos
    //paginate 
    const { page, limit } = req.body;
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
    const video = Like.find({
        target_type: "Video",
        likedBy: req.user._id
    })
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate({
            path: "target_id",
            select: "thumbnail title views likes owner",
            populate: {
                path: "owner",
                select: "username fullName avatar"
            }
        });
})

export {
    LikeContent,
    RemoveLike,
    getLikedVideos
}