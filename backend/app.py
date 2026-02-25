from flask import Flask, request, jsonify
from flask_cors import CORS
import mysql.connector

app = Flask(__name__)
# Enable CORS so your Live Server (port 5500) can talk to Flask (port 5000)
CORS(app)

# --- Database Configuration ---
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '2005', # <--- CHANGE THIS TO YOUR MYSQL PASSWORD!
    'database': 'financeflow'
}

def get_db_connection():
    return mysql.connector.connect(**db_config)

# ==========================================
# CATEGORIES API
# ==========================================
@app.route('/api/categories', methods=['GET'])
def get_categories():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute('SELECT * FROM categories')
    categories = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(categories)

# ==========================================
# TRANSACTIONS API
# ==========================================
@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    # Fetch transactions and format them for the frontend
    cursor.execute('SELECT * FROM transactions')
    transactions = cursor.fetchall()
    
    # Format the dates so JSON can read them, and map 'transaction_date' to 'date'
    for t in transactions:
        t['date'] = t['transaction_date'].strftime('%Y-%m-%d')
        # Ensure amount is a float (Decimal types are sometimes returned)
        t['amount'] = float(t['amount']) 
        
    cursor.close()
    conn.close()
    return jsonify(transactions)

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    data = request.json
    conn = get_db_connection()
    cursor = conn.cursor()
    query = '''
        INSERT INTO transactions (transaction_date, type, category_id, description, amount) 
        VALUES (%s, %s, %s, %s, %s)
    '''
    values = (data['date'], data['type'], data['category_id'], data['description'], data['amount'])
    
    cursor.execute(query, values)
    conn.commit()
    new_id = cursor.lastrowid
    
    cursor.close()
    conn.close()
    return jsonify({'message': 'Transaction added successfully', 'id': new_id}), 201

@app.route('/api/transactions/<int:id>', methods=['PUT'])
def update_transaction(id):
    data = request.json
    conn = get_db_connection()
    cursor = conn.cursor()
    query = '''
        UPDATE transactions 
        SET transaction_date=%s, type=%s, category_id=%s, description=%s, amount=%s 
        WHERE id=%s
    '''
    values = (data['date'], data['type'], data['category_id'], data['description'], data['amount'], id)
    
    cursor.execute(query, values)
    conn.commit()
    
    cursor.close()
    conn.close()
    return jsonify({'message': 'Transaction updated successfully'})

@app.route('/api/transactions/<int:id>', methods=['DELETE'])
def delete_transaction(id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM transactions WHERE id = %s', (id,))
    conn.commit()
    
    cursor.close()
    conn.close()
    return jsonify({'message': 'Transaction deleted successfully'})

if __name__ == '__main__':
    # Run the Flask app on port 5000
    app.run(debug=True, port=5000)