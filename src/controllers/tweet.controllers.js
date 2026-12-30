import mongoose, { isValidObjectId } from "mongoose"
import {Tweet} from "../models/tweet.model.js"
import {User} from "../models/user.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import { Comment } from "../models/comment.model.js"
import { Like } from "../models/like.model.js"

const createTweet = asyncHandler(async (req, res) => {
    //TODO: create tweet
    const { content } = req.body;
    if(!typeof content === "string"){
        throw new ApiError(400, "Content must be a string");
    }
    if(!content || !content.trim()){
        throw new ApiError(400, "Content is required");
    }

    const tweet = await Tweet.create({
        content,
        owner: req.user._id,
        likes
    })
    return res.status(201).json(
        new ApiResponse(201, tweet, "Tweet created successfully")
    )
})

const getTweets = asyncHandler(async (req, res) => {
    // TODO: get user tweets
    const {
        page = "1",
        limit = "10",
        user_id = null,
        sortBy = "createdAt",
        sortType = "-1",
    } = req.query;

    if (user_id && !mongoose.Types.ObjectId.isValid(user_id)) {
        throw new ApiError(400, "Invalid user ID");
    }

    if (!["createdAt"].includes(sortBy)) {
        throw new ApiError(400, "Invalid sorting criteria");
    }

    if (!["-1", "1"].includes(sortType)) {
        throw new ApiError(400, "Invalid sort type");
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

    const filter = {};

    if (user_id) {
        filter.owner = user_id;
    }

    const tweets = await Tweet.find(filter)
        .sort({ sortBy : Number(sortType) })
        .skip((pageNum-1)*limitNum)
        .limit(limitNum);

    return res.status(200).json(
        new ApiResponse(200,  tweets, "Tweets fetched successfully")
    );
})

const  getTweetById = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(tweetId)) {
        throw new ApiError(400, "Invalid tweet ID");
    }

    const tweet = await Tweet.findById(tweetId);
    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }
    let isLiked = false;
    if(req.user){
        isLiked = !!(await Like.exists({
            target_type: "Tweet",
            target_id: tweetId,
            likedBy: req.user._id
        }));
    }
    await tweet.populate("owner", "username fullName avatar");

    return res.status(200).json(
        new ApiResponse(200, { ...tweet.toObject(), isLiked }, "Tweet fetched successfully")
    );
})

const updateTweet = asyncHandler(async (req, res) => {
    //TODO: update tweet
    const { tweetId } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(tweetId)) {
        throw new ApiError(400, "Invalid tweet ID");
    }
    const tweet = await Tweet.findById(tweetId);
    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }
    if(tweet.owner.toString() !== req.user._id.toString()){
        throw new ApiError(403, "Unauthorized to update this tweet");
    }
    if (!content || !content.trim()) {
        throw new ApiError(400, "Content is required");
    }

    const updatedTweet = await Tweet.findByIdAndUpdate(
        tweetId,
        { content },
        { new: true }
    );

    

    if (!updatedTweet) {
        throw new ApiError(404, "Tweet not found");
    }

    return res.status(200).json(
        new ApiResponse(200, updatedTweet, "Tweet updated successfully")
    );
})

const deleteTweet = asyncHandler(async (req, res) => {
    //TODO: delete tweet
    const { tweet_id } = req.params;

    if(!mongoose.Types.ObjectId.isValid(tweet_id)){
        throw new ApiError(400, "Invalid tweet ID");
    }
    const tweet = await Tweet.findById(tweet_id);
    if(!tweet){
        throw new ApiError(404, "Tweet not found");
    }
    // authorization check
    if(tweet.owner.toString() !== req.user._id.toString()){
        throw new ApiError(403, "Unauthorized to delete this tweet");
    }

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        await Like.deleteMany({ root_type: "Tweet", root_id: tweet_id }, { session });
        await Comment.deleteMany({ root_type: "Tweet", root_id: tweet_id }, { session });
        await Tweet.findByIdAndDelete(tweet_id, { session });
        
        await session.commitTransaction();
    } finally {
        session.endSession();
    }
    return res.sendStatus(204);
})

export {
    createTweet,
    getTweets,
    getTweetById,
    updateTweet,
    deleteTweet
}
