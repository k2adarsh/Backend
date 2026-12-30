import mongoose from "mongoose"
import {Comment} from "../models/comment.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import { Like } from "../models/like.model.js"

const getComments = asyncHandler(async (req, res) => {
    //TODO: get all comments for a video
    //const {videoId} = req.params
    const {page = 1, limit = 10} = req.query
    const { root_type, root_id, parent_type, parent_id } = req.query;
    //validate all the query params
    if(!["Video","Tweet"].includes(root_type)){
        throw new ApiError(401,"Invalid Root type")
    }
    if(!["Comment","null"].includes(parent_type)){
        throw new ApiError(401,"Invalid parent type")
    }
    if(!root_id){
        throw new ApiError(401,"Root id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(root_id)){
        throw new ApiError(401,"Invalid ROOT ID")
    }
    if(parent_id){
        if(!mongoose.Types.ObjectId.isValid(parent_id)){
            throw new ApiError(401,"Invalid PARENT ID")
        }
    }
    //validate pagination params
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

    const comments = await Comment.find({
        root_type,
        root_id,
        parent_type,
        parent_id
    })
    .sort({createdAt: -1})
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate("owner", "username fullName avatar")
    
    return res.status(200).json(
        new ApiResponse(200, comments, "Comments fetched successfully")
    );

})

const getCommentById = asyncHandler(async (req, res) => {
    const { commentId } = req.params;
    if(!mongoose.Types.ObjectId.isValid(commentId)){
        throw new ApiError(400,"Invalid comment ID")
    }
    
    const comment = await Comment.findById(commentId).populate("owner", "username fullName avatar")
    if(!comment){
        throw new ApiError(404,"Comment not found")
    }

    let isLiked = false;
    if(req.user){
        isLiked = !!(await Like.exists({
        target_type: "Comment",
        target_id: commentId,
        likedBy: req.user._id
    }))
    }
    
    return res.status(200).json(
        new ApiResponse(200, { ...comment.toObject(), isLiked }, "Comment fetched successfully")
    );
})

const addComment = asyncHandler(async (req, res) => {
    // TODO: add a comment to a video
    const { root_type, root_id, parent_type, parent_id } = req.body;
    if(!["Video","Tweet"].includes(root_type)){
        throw new ApiError(401,"Invalid Root type")
    }
    if(!["comment","null"].includes(parent_type)){
        throw new ApiError(401,"Invalid parent type")
    }
    if(!root_id){
        throw new ApiError(401,"Root id is required")
    }
    if(!mongoose.Types.ObjectId.isValid(root_id)){
        throw new ApiError(401,"Invalid ROOT ID")
    }
    if(parent_id){
        if(!mongoose.Types.ObjectId.isValid(parent_id)){
            throw new ApiError(401,"Invalid PARENT ID")
        }
    }
    if(parent_id && parent_type){
        const parentComment = await Comment.findById(parent_id)
        if(!parentComment){
            throw new ApiError(404,"Parent comment not found")
        }
        if(parentComment.root_type !== root_type || parentComment.root_id.toString() !== root_id){
            throw new ApiError(400,"Parent comment does not belong to the same root")
        }
    }
    const { content } = req.body;
    if(typeof content !== "string" || !content.trim()){
        throw new ApiError(400,"Content is required")   
    }
    const writer = req.user._id;

    const comment = await Comment.create({
        root_id,
        root_type,
        parent_id,
        parent_type,
        content,
        isdeleted: false,
        owner:writer
    })

    return res.status(200).json(
        new ApiResponse(201,comment,"Comment added")
    );
})

const updateComment = asyncHandler(async (req, res) => {
    // TODO: update a comment
    const { commentId } = req.params;
    const { content } = req.body;
    if(typeof content !== "string" || !content.trim()){
        throw new ApiError(400,"Content is required")   
    }
    if(!mongoose.ObjectId.isValid(commentId)){
        throw new ApiError(400,"Invalid comment ID")
    }
    const comment = await Comment.findById(commentId)
    if(!comment){
        throw new ApiError(404,"Comment not found")
    }
    if(comment.owner.toString() !== req.user._id.toString()){
        throw new ApiError(403,"Unauthorized to update this comment")
    }
    comment.content = content
    await comment.save()
    return res.status(200).json(
        new ApiResponse(200,comment,"Comment updated")
    );
})

const deleteComment = asyncHandler(async (req, res) => {
    // TODO: delete a comment
    const { commentId } = req.params;
    if(!mongoose.Types.ObjectId.isValid(commentId)){
        throw new ApiError(400,"Invalid comment ID")
    }
    const comment = await Comment.findById(commentId)
    if(!comment){
        throw new ApiError(404,"Comment not found")
    }
    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to delete this comment")
    }
    await Like.deleteMany({
        root_type: comment.root_type,
        root_id: comment.root_id,
        target_type: "Comment",
        target_id: comment._id
    })
    const hasReplies = await Comment.exists({
        parent_id: comment._id
    });
    if (!hasReplies) {
        await Comment.findByIdAndDelete(commentId);
    } else {
        comment.isdeleted = true;
        comment.content = "[deleted]";
        comment.likes = 0;
        await comment.save();
    }
    return res.status(200).json(
        new ApiResponse(200,null,"Comment deleted")
    );
})

export {
    getComments, 
    addComment, 
    updateComment,
    deleteComment
}
