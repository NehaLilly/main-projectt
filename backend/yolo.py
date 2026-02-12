from ultralytics import YOLO
import cv2
import numpy as np
import base64
import time
import mediapipe as mp

# =====================================================
# LOAD MODELS (ONCE)
# =====================================================

# YOLOv8
yolo_model = YOLO("yolov8n.pt")

# MediaPipe FaceMesh (REALTIME API – STABLE)
mp_face = mp.solutions.face_mesh
face_mesh = mp_face.FaceMesh(
    static_image_mode=False,
    max_num_faces=2,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)

# =====================================================
# CONFIDENCE THRESHOLDS
# =====================================================

CONF_THRESHOLDS = {
    "person": 0.55,
    "cell phone": 0.40,
    "book": 0.45,
}

# =====================================================
# STATE (per student)
# =====================================================

PERSON_FRAME_COUNT = {}
PERSON_LAST_ALERT = {}

COOLDOWN_SECONDS = 8
REQUIRED_FRAMES = 3

# =====================================================
# MAIN PIPELINE
# =====================================================

def detect_objects(base64_image: str, student_id: str):
    img_bytes = base64.b64decode(base64_image)
    np_arr = np.frombuffer(img_bytes, np.uint8)
    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if frame is None:
        return []

    events = []
    now = time.time()

    # ==================================================
    # YOLO OBJECT DETECTION
    # ==================================================

    results = yolo_model(frame, verbose=False)[0]

    persons, phones, books = [], [], []

    for box in results.boxes:
        cls_id = int(box.cls[0])
        label = yolo_model.names[cls_id]
        conf = float(box.conf[0])

        if label not in CONF_THRESHOLDS:
            continue
        if conf < CONF_THRESHOLDS[label]:
            continue

        if label == "person":
            persons.append(conf)
        elif label == "cell phone":
            phones.append(conf)
        elif label == "book":
            books.append(conf)

    # ---- MULTIPLE PEOPLE (YOLO) ----
    if len(persons) > 1:
        PERSON_FRAME_COUNT[student_id] = PERSON_FRAME_COUNT.get(student_id, 0) + 1
    else:
        PERSON_FRAME_COUNT[student_id] = 0

    if PERSON_FRAME_COUNT.get(student_id, 0) >= REQUIRED_FRAMES:
        last = PERSON_LAST_ALERT.get(student_id, 0)
        if now - last > COOLDOWN_SECONDS:
            events.append({
                "type": "possible_multiple_people",
                "confidence": max(persons),
            })
            PERSON_LAST_ALERT[student_id] = now
            PERSON_FRAME_COUNT[student_id] = 0

    if phones:
        events.append({
            "type": "phone_detected",
            "confidence": max(phones),
        })

    if books:
        events.append({
            "type": "book_detected",
            "confidence": max(books),
        })

    # ==================================================
    # MEDIAPIPE FACE ANALYSIS
    # ==================================================

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_results = face_mesh.process(rgb)

    # ---- FACE NOT VISIBLE ----
    if not mp_results.multi_face_landmarks:
        events.append({
            "type": "face_not_visible",
            "confidence": 1.0,
        })
        return events

    faces = mp_results.multi_face_landmarks

    # ---- MULTIPLE FACES ----
    if len(faces) > 1:
        events.append({
            "type": "multiple_faces_detected",
            "confidence": 1.0,
        })

    # ---- HEAD TURN (SIMPLE + STABLE) ----
    face = faces[0]
    nose = face.landmark[1]
    left_eye = face.landmark[33]
    right_eye = face.landmark[263]

    center_x = (left_eye.x + right_eye.x) / 2

    if nose.x < center_x - 0.03:
        events.append({
            "type": "head_turned",
            "direction": "left",
        })
    elif nose.x > center_x + 0.03:
        events.append({
            "type": "head_turned",
            "direction": "right",
        })

    return events
