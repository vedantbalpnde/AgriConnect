async function test() {
    const email = 'xyz@gmail.com';
    const password = 'Password123!';
    
    console.log('--- Testing Signup ---');
    try {
        const signupRes = await fetch('http://localhost:5001/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Test User',
                email: email,
                password: password,
                role: 'farmer'
            })
        });
        const signupData = await signupRes.json();
        console.log('Signup Result:', signupData);

        console.log('\n--- Testing Login ---');
        const loginRes = await fetch('http://localhost:5001/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const loginData = await loginRes.json();
        console.log('Login Result:', loginData);
    } catch (err) {
        console.error('Network Error:', err.message);
        console.log('Is the backend server running?');
    }
}

test();
