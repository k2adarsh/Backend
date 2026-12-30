import { Router } from "express";

import{
    createTweet,
    getTweets,
    getTweetById,
    updateTweet,
    deleteTweet
}
from "../controllers/tweet.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

router.route("/create").post(verifyJWT, createTweet);
router.route("/").get(getTweets);
router.route("/:tweet_id").get(optionalauth, getTweetById);
router.route("/:tweet_id").patch(verifyJWT, updateTweet);
router.route("/:tweet_id").delete(verifyJWT, deleteTweet);


const router = Router();

export default router;
