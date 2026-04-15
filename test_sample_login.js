async function testSampleLogin() {
    const email = 'farmer@agriconnect.com';
    const password = 'Password123!';
    
    console.log('--- Testing Sample User Login ---');
    try {
        const loginRes = await fetch('http://localhost:5001/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const loginData = await loginRes.json();
        console.log('Login Result:', loginData);
    } catch (err) {
        console.error('Network Error:', err.message);
    }
}

testSampleLogin();
