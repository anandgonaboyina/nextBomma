require('dotenv').config();
const express = require("express");
const cors = require("cors")
const connectDB = require("./config/db")
const app = express();
const port = process.env.PORT || 3001;


app.use(cors());
app.use(express.json());

app.use("/api/users", require("./routes/userRoutes"))
app.use('/api/media', require('./routes/mediaRoutes'));
// app.listen(port, (e)=>
// {
//     if(!e)
//     console.log("server running at " + port);
//     else
//     console.log("error :" + e.message)
// }
// )

connectDB().then(() => {
  app.listen(port, () => {
    console.log(`Server running at ${port}`);
  });
});