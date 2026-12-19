import {v2 as cloudinary} from "cloudinary"
import fs from "fs"         //file system

    // Configuration
    cloudinary.config({ 
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
        api_key: process.env.CLOUDINARY_API_KEY, 
        api_secret: process.env.CLOUDINARY_API_SECRET // Click 'View API Keys' above to copy your API secret
    });
    
    const uploadOnCloudinary = async (localFilePath) => {
        try{
            if(!localFilePath)return null;
            const result = await cloudinary.uploader.upload(localFilePath);
            fs.unlinkSync(localFilePath); // Delete the temporary file
            return result;
        }
        catch(error){
            fs.unlinkSync(localFilePath); // Delete the temporary file
            console.error("Error uploading to Cloudinary:", error);
            throw error;
        }
    }

    const deleteFromCloudinary = async (publicId, resourceType) => {
        if(typeof publicId !== "string" || !publicId.trim()){
            throw new TypeError("A Cloudinary public ID is required");
        }
        if(!["image", "video"].includes(resourceType)){
            throw new TypeError("Resource type must be image or video");
        }

        const response = await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType
        });
        if(response?.result === "ok" || response?.result === "not found"){
            return response;
        }

        throw new Error("Unexpected Cloudinary deletion result: " + response?.result, {
            cause: response
        });
    }

    export {uploadOnCloudinary, deleteFromCloudinary}