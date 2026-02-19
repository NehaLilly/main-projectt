from ultralytics import YOLO
import cv2
import numpy as np
import base64
import time
import mediapipe as mp

# =====================================================
# LOAD MODELS (ONCE)
# =====================================================

yolo_model = YOLO("yolov8n.pt")

mp_face = mp.solutions.face_mesh
face_mesh = mp_face.FaceMesh(
    static_image_mode=False,
    max_num_faces=2,   # allow detection, logic still single-student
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

PHONE_LAST_SEEN = {}
LOOKING_DOWN_COUNT = {}

FACE_MISSING_COUNT = {}

# =====================================================
# CONFIG
# =====================================================

REQUIRED_FRAMES = 3
COOLDOWN_SECONDS = 8

PHONE_MEMORY_SECONDS = 5
LOOKING_DOWN_REQUIRED = 3
FACE_MISSING_REQUIRED = 3

LOOK_DOWN_THRESH = 0.035

# =====================================================
# MAIN PIPELINE
# =====================================================

def detect_objects(base64_image: str, student_id: str):
    img_bytes = base64.b64decode(base64_image)
    np_arr = np.frombuffer(img_bytes, np.uint8)
    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if frame is None:
        return []

    now = time.time()
    events = []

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

    # ---- MULTIPLE PEOPLE (PRIMARY) ----
    if len(persons) > 1:
        PERSON_FRAME_COUNT[student_id] = PERSON_FRAME_COUNT.get(student_id, 0) + 1
    else:
        PERSON_FRAME_COUNT[student_id] = 0

    if PERSON_FRAME_COUNT.get(student_id, 0) >= REQUIRED_FRAMES:
        last = PERSON_LAST_ALERT.get(student_id, 0)
        if now - last > COOLDOWN_SECONDS:
            events.append({
                "type": "multiple_people_detected",
                "count": len(persons),
                "confidence": round(max(persons), 2),
            })
            PERSON_LAST_ALERT[student_id] = now
            PERSON_FRAME_COUNT[student_id] = 0

    # ---- PHONE ----
    if phones:
        PHONE_LAST_SEEN[student_id] = now
        events.append({
            "type": "phone_detected",
            "confidence": round(max(phones), 2),
        })

    # ---- BOOK ----
    if books:
        events.append({
            "type": "book_detected",
            "confidence": round(max(books), 2),
        })

    # ==================================================
    # MEDIAPIPE FACE ANALYSIS
    # ==================================================

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_results = face_mesh.process(rgb)

    # ---- FACE NOT VISIBLE ----
    if not mp_results.multi_face_landmarks:
        FACE_MISSING_COUNT[student_id] = FACE_MISSING_COUNT.get(student_id, 0) + 1

        if FACE_MISSING_COUNT[student_id] >= FACE_MISSING_REQUIRED:
            events.append({
                "type": "face_not_visible",
                "confidence": 1.0,
            })
        return events
    else:
        FACE_MISSING_COUNT[student_id] = 0

    faces = mp_results.multi_face_landmarks

    # ---- MULTIPLE FACES (SECONDARY) ----
    if len(faces) > 1:
        events.append({
            "type": "multiple_faces_detected",
            "confidence": 1.0,
        })

    # ==================================================
    # HEAD POSE + LOOKING DOWN
    # ==================================================

    face = faces[0]

    nose = face.landmark[1]
    left_eye = face.landmark[33]
    right_eye = face.landmark[263]

    eye_center_x = (left_eye.x + right_eye.x) / 2
    eye_center_y = (left_eye.y + right_eye.y) / 2

    # ---- HEAD TURN ----
    if nose.x < eye_center_x - 0.03:
        events.append({"type": "head_turned", "direction": "left"})
    elif nose.x > eye_center_x + 0.03:
        events.append({"type": "head_turned", "direction": "right"})

    # ---- LOOKING DOWN (PHONE-AWARE) ----
    nose_drop = nose.y - eye_center_y
    head_down = nose_drop > LOOK_DOWN_THRESH

    phone_recent = (
        student_id in PHONE_LAST_SEEN and
        now - PHONE_LAST_SEEN[student_id] < PHONE_MEMORY_SECONDS
    )

    count = LOOKING_DOWN_COUNT.get(student_id, 0)

    if head_down and phone_recent:
        count += 1
    else:
        count = max(0, count - 1)

    LOOKING_DOWN_COUNT[student_id] = count

    if count >= LOOKING_DOWN_REQUIRED:
        events.append({
            "type": "looking_down",
            "confidence": round(nose_drop, 2),
        })
        LOOKING_DOWN_COUNT[student_id] = 0

    return events
