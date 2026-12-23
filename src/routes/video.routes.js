import { Router } from "express";

import {
    getVideoById,
    publishAVideo,
}
from "../controllers/video.controllers.js";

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

router.route("/getVideo/:videoId").get(
    verifyJWT,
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

export default router;
