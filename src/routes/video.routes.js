import { Router } from "express";

import {
    getVideoById,
    publishAVideo,
    updateVideo,
    updateVisibility,
    getAllVideos,
    incrementViews,
    deleteVideo
}
from "../controllers/video.controllers.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router.route("/publish").post(
    verifyJWT,
    upload.fields(
        [
            {name : "videoFile" , maxCount: 1},
            {name : "thumbnail" , maxCount: 1}   
        ]
    ),
    publishAVideo
);
router.route("/getVideos").get(getAllVideos);

router.route("/getVideo/:videoId").get(
    optionalAuth,
    getVideoById
);

router.route("/updateVideo/:videoId").patch(
    verifyJWT,
    upload.single("thumbnail"),
    updateVideo
);

router.route("/updateVisibility/:videoId").patch(
    verifyJWT,
    updateVisibility
);

router.route("/incrementViews/:videoId").patch(
    incrementViews
);

router.route("/deleteVideo/:videoId").delete(
    verifyJWT,
    deleteVideo
);

export default router;
