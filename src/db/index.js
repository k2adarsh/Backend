import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDB = async() =>{
    try{
      const connectionInstance = await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.VIDEOTUBE_DB_NAME || DB_NAME })
      console.log( `\n MongoDB connected !! DB  HOST: ${connectionInstance.connection.host}`);
    }
    catch(eror){
        console.log("MONGO DB CONNECTION EROR", eror);
        process.exit(1);
    }
}

export default connectDB