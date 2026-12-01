const mongoose = require("mongoose");

const connectDB = async ()=>{
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URL);
        conosle.log(`MongoDB connected : ${conn.connection.host}`);
    }
    catch(error)
    {
        conosle.log(`MongoDB Error : ${error.message}`);
        process.exit(1);
    }
}

module.exports = connectDB;