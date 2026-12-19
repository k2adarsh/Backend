import {asyncHandler} from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";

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

    const videoFileCloudinaryResult = await uploadOnCloudinary(videoFilePath);
    const thubnailCloudinaryResult = await uploadOnCloudinary(thumbnailPath);

    if(!videoFileCloudinaryResult || !thubnailCloudinaryResult){
        throw new ApiError(500, "Failed to upload video or thumbnail to Cloudinary");
    }

    const newVideo = await Video.create({
        title,
        description,
        visibility,
        videoFile: videoFileCloudinaryResult.secure_url,
        videoPublicId: videoFileCloudinaryResult.public_id,
        thumbnail: thubnailCloudinaryResult.secure_url,
        thumbnailPublicId: thubnailCloudinaryResult.public_id,
        owner: req.user._id,
        duration: videoFileCloudinaryResult.duration || 0
    });

    return res.status(201).json(
    new ApiResponse(201, newVideo, "Video published successfully")
);
});

const getVideoById = asyncHandler(async (req, res) => {

});

const getAllVideos = asyncHandler(async (req, res) => {

});

const updateVideo = asyncHandler(async (req, res) => {

});

const updateVisibility = asyncHandler(async (req, res) => {

});

const incrementViews = asyncHandler(async (req, res) => {

});

const deleteVideo = asyncHandler(async (req, res) => {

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