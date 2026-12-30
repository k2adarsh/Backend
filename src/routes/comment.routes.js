import {router} from "express";

import{
    createComment,
    getComments,
    getCommentById,
    updateComment,
    deleteComment
}
from "../controllers/comment.controllers.js";

router.route("/create").post(verifyJWT, createComment);
router.route("/").get(getComments);
router.route("/:comment_id").get(optionalauth, getCommentById);
router.route("/:comment_id").patch(verifyJWT, updateComment);
router.route("/:comment_id").delete(verifyJWT, deleteComment);

const router = Router();
export default router;