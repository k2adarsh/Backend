import {router} from "express";

import {
    LikeContent,
    RemoveLike,
    getLikedVideos,
}
from "../controllers/like.controllers.js";

router.route("/create").post(verifyJWT, LikeContent);
router.route("/remove").post(verifyJWT, RemoveLike);
router.route("/liked-videos").get(verifyJWT, getLikedVideos);


const router = Router();
export default router;