import {asyncHandler} from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { Comment } from "../models/comment.model.js";
import { Likes } from "../models/like.model.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { optionalAuth, verifyJWT } from "../middlewares/auth.middleware.js";

const publishAVideo = asyncHandler(async (req, res) => {
    const {title, description, visibility} = req.body;

    if(typeof title !== "string" || typeof description !== "string" || !title || !description )
        throw new ApiError(400, "invalid title or description");
    if (!["public", "private", "unlisted"].includes(visibility)) {
    throw new ApiError(400, "Invalid visibility");
    }

    const videoFilePath = req.files?.videoFile?.[0]?.path;
    const thumbnailPath = req.files?.thumbnail?.[0]?.path;

    if(!videoFilePath){
        throw new ApiError(400, "VideoFile Required");
    }
    if(!thumbnailPath){
        throw new ApiError(400, "Thumbnail Requirred");
    }

    // const videoFileCloudinaryResult = await uploadOnCloudinary(videoFilePath);
    // const thumbnailCloudinaryResult = await uploadOnCloudinary(thumbnailPath);

    // if(!videoFileCloudinaryResult || !thumbnailCloudinaryResult){
    //     if(videoFileCloudinaryResult){
    //         await deleteFromCloudinary(videoFileCloudinaryResult?.public_id,"video");
    //     }
    //     if(thumbnailCloudinaryResult?.public_id){
    //         await deleteFromCloudinary(thumbnailCloudinaryResult?.public_id,"image");
    //     }
        
    //     throw new ApiError(500, "Failed to upload video or thumbnail to Cloudinary");
    // }
    let videoFileCloudinaryResult;
    let thumbnailCloudinaryResult;
    try{
        videoFileCloudinaryResult = await uploadOnCloudinary(videoFilePath);
        thumbnailCloudinaryResult = await uploadOnCloudinary(thumbnailPath);
    }
    catch(error){
        try{
            if(videoFileCloudinaryResult){
                await deleteFromCloudinary(videoFileCloudinaryResult?.public_id,"video");
            }
        }
        catch(cleanupError){
            console.error("Cloudinary rollback failed:", {
                public_id: videoFileCloudinaryResult.public_id,
                resource_type: "video",
                error: cleanupError.message,
                timestamp: new Date()
            });
        }
        try{
            if(thumbnailCloudinaryResult){
                await deleteFromCloudinary(thumbnailCloudinaryResult?.public_id,"image");
            }
        }
        catch(cleanupError){
            console.error("Cloudinary rollback failed:", {
                public_id: thumbnailCloudinaryResult.public_id,
                resource_type: "image",
                error: cleanupError.message,
                timestamp: new Date()
            });
        }
        throw new ApiError(500, "Failed to upload on Cloudinary");
    }



    const newVideo = await Video.create({
        title,
        description,
        visibility,
        videoFile: videoFileCloudinaryResult.secure_url,
        videoPublicId: videoFileCloudinaryResult.public_id,
        thumbnail: thumbnailCloudinaryResult.secure_url,
        thumbnailPublicId: thumbnailCloudinaryResult.public_id,
        owner: req.user._id,
        duration: videoFileCloudinaryResult.duration || 0
    });

    return res.status(201).json(
    new ApiResponse(201, newVideo, "Video published successfully")
);
});

const getVideoById = asyncHandler(async (req, res) => {
    //extract id
    //check from db its published status 
    //will check if video is not private
    //if not pvt send the cloudinary link to fromtend in response 
    const {video_id} = req.params;
    const video = await Video.findById(video_id);
    if(!video)throw new ApiError(400,"Invalid Video Request");

    if(video.visibility === "private" && video.owner.toString()!= req.user?._id.toString()){
        throw new ApiError("Invalid Request Video Private")
    }
    video.populate("owner","username fullName avatar");
    let isLiked = false;
    if(req.user){
        isLiked = !!(await Likes.exists({
            target_type: "Video",
            target_id: video._id,
            user: req.user._id
        }));
    }
    return res.status(200).json(
        new ApiResponse(
            200,
            { ...video.toObject(), isLiked },
            "Video fetched successfully"
        )
    );
});

const getAllVideos = asyncHandler(async (req, res) => {
    const {
        page = "1",
        limit = "10",
        user_id,
        sortBy = "createdAt",
        sortType = "-1",
        search
    } = req.query;

    if (user_id && !mongoose.Types.ObjectId.isValid(user_id)) {
        throw new ApiError(400, "Invalid user ID");
    }

    if(!["createdAt","views"].includes(sortBy)){
        throw new ApiError(400, "Invalid sorting criteria");
    }

    if(!["-1","1"].includes(sortType)){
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

    const filter = { visibility: "public" };
    if(search){
        filter.title = {
        $regex: search,
        $options: "i"
    };
    }
    
    if (user_id) {
        filter.owner = new mongoose.Types.ObjectId(user_id);
    }

    const video = await Video.aggregate([
        {
            $match : filter
        },
        {
            $sort: {
                [sortBy]: Number(sortType),
                _id: 1
            }
        },
        // add pipelines to fetch owner avatar and name 
        { $skip: (pageNum-1)*limitNum },
        { $limit: limitNum },
        {
            $lookup: {
                from: 'users',         // The exact name of the other collection in your DB
                localField: 'owner',  // The reference field in the current document
                foreignField: '_id',   // The matching ID field in the 'users' collection
                as: 'owner_details'      // The name of the new array field to store the fetched data
            }

        },
        {
            $project: {
                title: 1,
                thumbnail: 1,
                views: 1,
                duration: 1,
                createdAt: 1,
                ownerName: {
                    $arrayElemAt: ["$owner_details.username", 0]
                },
                ownerAvatar: {
                    $arrayElemAt: ["$owner_details.avatar", 0]
                }
            }
        }
    ])
    return res.status(200).json(
        new ApiResponse(
            200,
            video,
            "Videos fetched successfully"
        )
    );
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body;
    const thumbnailLocalPath = req.file?.path;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to update this video");
    }

    if (
        title === undefined &&
        description === undefined &&
        !thumbnailLocalPath
    ) {
        throw new ApiError(400, "No fields provided to update");
    }

    const updateFields = {};

    if (title !== undefined) {
        if (typeof title !== "string" || !title.trim()) {
            throw new ApiError(400, "Invalid title");
        }
        updateFields.title = title.trim();
    }

    if (description !== undefined) {
        if (typeof description !== "string") {
            throw new ApiError(400, "Invalid description");
        }
        updateFields.description = description.trim();
    }

    let thumbnailCloudinaryResult;

    if (thumbnailLocalPath) {
        thumbnailCloudinaryResult = await uploadOnCloudinary(thumbnailLocalPath);
        updateFields.thumbnail = thumbnailCloudinaryResult.secure_url;
        updateFields.thumbnailPublicId = thumbnailCloudinaryResult.public_id;
    }
    let oldThumbnailPublic_id = video.thumbnailPublicId;
    //save here but if saving fails we will have a orphan file in cloud
    try {
        video.set(updateFields);
        await video.save();
    }
    catch (error) {
        try {
            await deleteFromCloudinary(thumbnailCloudinaryResult?.public_id, "image");
        }
        catch (cleanupError) {
            console.error("Cloudinary rollback failed:", {
                public_id: thumbnailCloudinaryResult.public_id,
                resource_type: "image",
                error: cleanupError.message,
                timestamp: new Date()
            });
        }
        throw new ApiError(500, "Failed to update video");
    }


    if (
        thumbnailCloudinaryResult &&
        oldThumbnailPublic_id &&
        oldThumbnailPublic_id !== thumbnailCloudinaryResult.public_id
    ) {
        try {
            await deleteFromCloudinary(oldThumbnailPublic_id, "image");
        }
        catch (cleanupError) {
            console.error("Cloudinary rollback failed:", {
                public_id: oldThumbnailPublic_id,
                resource_type: "image",
                error: cleanupError.message,
                timestamp: new Date()
            });
        }
    }
    return res.status(200).json(
        new ApiResponse(200, null, "Video updated successfully")
    );
});

const updateVisibility = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { visibility } = req.body ?? {};

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    if (!["public", "private", "unlisted"].includes(visibility)) {
        throw new ApiError(400, "Invalid visibility");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to update video visibility");
    }

    video.visibility = visibility;
    await video.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            { visibility: video.visibility },
            "Video visibility updated successfully"
        )
    );
});

const incrementViews = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }
    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }
    if (video.visibility === "private" && video.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(403, "Unauthorized to increment views for this video");
    }
    if (video.visibility === "public" || video.visibility === "unlisted" || (video.visibility === "private" && video.owner.toString() === req.user?._id.toString())) {
        await Video.findByIdAndUpdate(videoId, {
            $inc: { views: 1 }
        });
    }
    return res.status(200).json(
        new ApiResponse(
            200,
            null,
            "Video views incremented successfully"
        )
    );
});

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to delete this video");
    }
    let videoPublicId = video.videoPublicId;
    let thumbnailPublicId = video.thumbnailPublicId;
    //starting transcation here
    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        await Likes.deleteMany({ root_type: "Video", root_id: videoId }, { session });
        await Comment.deleteMany({ root_type: "Video", root_id: videoId }, { session });
        await Video.findByIdAndDelete(videoId, { session });
        await User.updateMany(
            { watchHistory: videoId },
            { $pull: { watchHistory: videoId } },
            { session }
        );
        await session.commitTransaction();
    } finally {
        session.endSession();
    }
    try{
        await deleteFromCloudinary(videoPublicId, "video");
        await deleteFromCloudinary(thumbnailPublicId, "image");
    }
    catch(error){
        console.error("Cloudinary deletion failed:", {
            videoPublicId,
            thumbnailPublicId,
            error
        });
    }
    return res.sendStatus(204);
});

export {
    publishAVideo,
    getVideoById,
    getAllVideos,
    updateVideo,
    updateVisibility,
    incrementViews,
    deleteVideo
};  