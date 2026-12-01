const mongoose = require("mongoose");
const {Schema} = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = new Schema(
    {
        username:{
            type:String,
            required:[true, "Username is required"],
            trim:true
        },
        email:{
            type:String,
            unique:true,
            required:[true, "Email is required"],
            lowercase:true,
            trim:true
        },
        password:{
            type:String,
            required:[true, "Password is required"],
            minlength: [8, 'Password must be at least 8 characters long'],
            maxlength: [128, 'Password cannot exceed 128 characters'],
            validate:{
                validator: function(value)
                {
                    const hasNumber = /[\d]/.test(value);
                    const hasLowercase = /[a-z]/.test(value);
                    const hasUppercase = /[A-Z]/.test(value);
                    const hasAllowedSpecial = /[#@*$]/.test(value);
                    const onlyAllowedChars = /^[A-Za-z0-9#$*@]+$/.test(value);
                    return (hasNumber && hasLowercase && hasUppercase && hasAllowedSpecial && onlyAllowedChars)
                    //for oneline write :  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[#*+&-])[A-Za-z0-9#*+&-]+$/.test(value);
                },
                message:'Password must contain at least one uppercase letter, one lowercase letter, one number, and one at least one of: # * $ @ (no other symbols allowed)'
            }
        },
    googleId: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    },
    { timestamps:true }
)

// Hash password automatically before saving (runs AFTER schema validation)
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

// Helper method to check plain-text password against stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);