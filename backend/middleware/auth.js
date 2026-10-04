const { supabase, mapProfile } = require('../lib/supabase');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];

      // 1. Verify token strictly via native Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.getUser(token);
      if (authError || !authData?.user) {
        return res.status(401).json({ message: 'Not authorized, invalid or expired session token' });
      }

      const userId = authData.user.id;
      const userEmail = authData.user.email;

      // 2. Fetch user profile from Supabase profiles table
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !profile) {
        return res.status(401).json({ message: 'Not authorized, user profile not found' });
      }

      req.user = mapProfile(profile, userEmail);
      return next();
    } catch (error) {
      console.error('Auth protect error:', error.message);
      return res.status(401).json({ message: 'Not authorized, token verification failed' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token provided' });
};

module.exports = { protect };
