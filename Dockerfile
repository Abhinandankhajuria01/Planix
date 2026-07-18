# Use official light-weight Python base image
FROM python:3.11-slim

# Set environment variables to optimize Python execution
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Set the working directory inside the container
WORKDIR /app

# Copy the dependencies list
COPY requirements.txt /app/

# Install the Python dependencies (psycopg2-binary handles postgres without needing build tools)
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application code
COPY . /app/

# Create a non-root user and switch to it (security best practice)
RUN adduser --disabled-password --gecos '' appuser && chown -R appuser:appuser /app
USER appuser

# Expose port 8000 for FastAPI
EXPOSE 8000

# Start the uvicorn server in production mode
# --no-access-log reduces info leakage; use a reverse proxy for access logs.
CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
